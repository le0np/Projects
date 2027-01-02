"""Combine the owner's Mixamo exports. Run via npm run assets:bandit (Blender 4.3)."""
from pathlib import Path
import bpy
from mathutils import Matrix

ROOT = Path(__file__).resolve().parents[2] / "assets-src"
SOURCE = ROOT / "source" / "enemy_bandit"
OUTPUT = ROOT / "incoming" / "enemy_bandit" / "rigged.glb"
CLIPS = ("idle", "walk", "run", "slash", "roll", "impact", "death")
HIPS = "mixamorig:Hips"


def load(name):
    bpy.ops.import_scene.fbx(filepath=str(SOURCE / (name + ".fbx")), global_scale=100)
    rig, = (o for o in bpy.context.selected_objects if o.type == "ARMATURE")
    if HIPS not in rig.pose.bones or not rig.animation_data.action:
        raise ValueError(f"{name}: missing Mixamo animation")
    return rig


def bake(name, source, target):
    # The skinned FBX and the animation-only files have different bind matrices.
    # Sample the original poses, then express them in the skinned rig's local space.
    action = source.animation_data.action
    start, end = map(int, action.frame_range)
    bones = target.data.bones
    if set(bones.keys()) != set(source.data.bones.keys()):
        raise ValueError(f"{name}: incompatible skeleton")
    frames = []
    for frame in range(start, end + 1):
        bpy.context.scene.frame_set(frame)
        frames.append({b.name: b.matrix.copy() for b in source.pose.bones})
    travel = frames[-1][HIPS].translation.z - frames[0][HIPS].translation.z
    if name == "run" and travel < 0:
        # The supplied run is a backpedal. Reverse the stride for forward travel.
        frames.reverse()
    print(f"{name}: {len(frames)} frames, original forward travel {travel:.4f}")
    source.animation_data.action = None
    bpy.data.actions.remove(action)
    result = bpy.data.actions.new(name)
    target.animation_data.action = result
    previous = {}
    for frame, pose in enumerate(frames, 1):
        for bone in bones:
            parent = bone.parent
            local = pose[bone.name]
            rest = bone.matrix_local
            if parent:
                local = pose[parent.name].inverted() @ local
                rest = parent.matrix_local.inverted() @ rest
            elif bone.name == HIPS and name in ("walk", "run", "roll", "slash"):
                # Mixamo Y is up. Keep the vertical arc, never translate twice.
                local = local.copy()
                local.translation.x = 0
                local.translation.z = 0
            pb = target.pose.bones[bone.name]
            basis = rest.inverted() @ local
            q = basis.to_quaternion()
            if bone.name in previous:
                q.make_compatible(previous[bone.name])
            previous[bone.name] = q
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            pb.location = basis.translation
            pb.keyframe_insert("location", frame=frame)
    target.animation_data.action = None
    track = target.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, result)
    track.mute = True


bpy.ops.wm.read_factory_settings(use_empty=True)
main = load("idle")
for clip in CLIPS:
    src = main if clip == "idle" else load(clip)
    bake(clip, src, main)
    if src != main:
        bpy.ops.object.delete()
for track in main.animation_data.nla_tracks:
    track.mute = False
for pb in main.pose.bones:
    pb.matrix_basis = Matrix.Identity(4)
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(OUTPUT), export_format='GLB', export_animation_mode='NLA_TRACKS',
    export_force_sampling=True, export_frame_range=False, export_anim_slide_to_zero=True,
    export_rest_position_armature=True, export_image_format='AUTO',
)
