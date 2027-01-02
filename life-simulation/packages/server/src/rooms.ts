/**
 * T14: private rooms. A host creates a room with a short code (`KX4P`, link `/r/KX4P`); friends who
 * open the link join its waiting room, pick a name and a career, and the host starts the life.
 * Empty seats are filled by bots. Nobody can join once the life has started; an empty room is gone.
 */
import { randomInt } from "node:crypto";

/** No look-alike characters (0/O, 1/I/L). */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 4;

export interface RoomMember {
  userId: string;
  name: string;
  career: string;
  /** T25: life in chapters (picked at random at the start if missing). */
  dream?: string;
  flaw?: string;
  /** T26: how others' lives refer to you if you appear in them; "none" (or missing) = stay out. */
  pronouns?: "he" | "she" | "none";
}

/** T16: how long the room waits for someone before the town plays their year (× the server's AFK time). */
export const PACES = { quick: 0.5, normal: 1, relaxed: 2 } as const;
export type Pace = keyof typeof PACES;

export interface Room {
  code: string;
  /** T16: the host's settings (missing = normal). */
  pace?: Pace;
  hostId: string;
  members: RoomMember[];
  state: "waiting" | "playing";
  createdAt: number;
  /** T18: how many lives this room has started (2+ = they played again). */
  rounds?: number;
}

export type JoinError = "not_found" | "started" | "full";

/** What every member sees in the waiting room. */
export interface RoomView {
  code: string;
  hostId: string;
  members: (RoomMember & { isHost: boolean })[];
  state: Room["state"];
  maxPlayers: number;
  pace: Pace;
  /** T16: seconds of waiting for each pace (they follow the server's AFK time). */
  waits: Record<Pace, number>;
}

export class Rooms {
  private readonly rooms = new Map<string, Room>();
  /** userId → room code (a player is in at most one room). */
  private readonly byUser = new Map<string, string>();

  /** Called with a room's code whenever it changes or goes away (to save it). */
  onChange: (code: string) => void = () => {};

  constructor(
    private readonly maxPlayers: number,
    private readonly now: () => number = Date.now,
    /** T16: the server's AFK time, for the pace labels. */
    private readonly afkSeconds = 90,
  ) {}

  /** Puts back a room saved before a restart. */
  restore(room: Room): void {
    this.rooms.set(room.code, room);
    for (const m of room.members) this.byUser.set(m.userId, room.code);
  }

  get size(): number {
    return this.rooms.size;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  roomOf(userId: string): Room | undefined {
    const code = this.byUser.get(userId);
    return code ? this.rooms.get(code) : undefined;
  }

  view(room: Room): RoomView {
    return {
      code: room.code,
      hostId: room.hostId,
      members: room.members.map((m) => ({ ...m, isHost: m.userId === room.hostId })),
      state: room.state,
      maxPlayers: this.maxPlayers,
      pace: room.pace ?? "normal",
      waits: Object.fromEntries(Object.entries(PACES).map(([k, f]) => [k, Math.round(this.afkSeconds * f)])) as Record<Pace, number>,
    };
  }

  create(host: RoomMember): Room {
    this.leave(host.userId);
    let code = "";
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
    while (this.rooms.has(code));
    const room: Room = { code, hostId: host.userId, members: [{ ...host }], state: "waiting", createdAt: this.now() };
    this.rooms.set(code, room);
    this.byUser.set(host.userId, code);
    this.onChange(code);
    return room;
  }

  join(code: string, member: RoomMember): { ok: true; room: Room } | { ok: false; error: JoinError } {
    const room = this.get(code);
    if (!room) return { ok: false, error: "not_found" };
    const existing = room.members.find((m) => m.userId === member.userId);
    if (existing) {
      // Re-joining (a refresh): just update name and career.
      if (room.state === "waiting") Object.assign(existing, { name: member.name, career: member.career, ...(member.dream ? { dream: member.dream } : {}), ...(member.flaw ? { flaw: member.flaw } : {}), ...(member.pronouns ? { pronouns: member.pronouns } : {}) });
      this.onChange(room.code);
      return { ok: true, room };
    }
    if (room.state !== "waiting") return { ok: false, error: "started" };
    if (room.members.length >= this.maxPlayers) return { ok: false, error: "full" };
    this.leave(member.userId);
    room.members.push({ ...member });
    this.byUser.set(member.userId, room.code);
    this.onChange(room.code);
    return { ok: true, room };
  }

  update(userId: string, change: Partial<Pick<RoomMember, "name" | "career" | "dream" | "flaw" | "pronouns">>): Room | undefined {
    const room = this.roomOf(userId);
    const me = room?.members.find((m) => m.userId === userId);
    if (!room || !me || room.state !== "waiting") return undefined;
    Object.assign(me, change);
    this.onChange(room.code);
    return room;
  }

  /** Leaves the room; the host passes to the next member; an empty room is removed. */
  leave(userId: string): Room | undefined {
    const room = this.roomOf(userId);
    this.byUser.delete(userId);
    if (!room) return undefined;
    room.members = room.members.filter((m) => m.userId !== userId);
    this.onChange(room.code);
    if (room.members.length === 0) {
      this.rooms.delete(room.code);
      return undefined;
    }
    if (room.hostId === userId) room.hostId = (room.members[0] as RoomMember).userId;
    return room;
  }

  /** T16: only the host changes the room's settings, while waiting. */
  setPace(userId: string, pace: Pace): Room | undefined {
    const room = this.roomOf(userId);
    if (!room || room.hostId !== userId || room.state !== "waiting") return undefined;
    room.pace = pace;
    this.onChange(room.code);
    return room;
  }

  /** Only the host can start, while waiting. */
  start(userId: string): { ok: true; room: Room } | { ok: false; error: "not_in_room" | "not_host" | "started" } {
    const room = this.roomOf(userId);
    if (!room) return { ok: false, error: "not_in_room" };
    if (room.hostId !== userId) return { ok: false, error: "not_host" };
    if (room.state !== "waiting") return { ok: false, error: "started" };
    room.state = "playing";
    room.rounds = (room.rounds ?? 0) + 1;
    this.onChange(room.code);
    return { ok: true, room };
  }

  /** The life is over: everyone still in the room is back in its waiting room (T17: play again). */
  finished(code: string): Room | undefined {
    const room = this.get(code);
    if (room) {
      room.state = "waiting";
      this.onChange(room.code);
    }
    return room;
  }
}
