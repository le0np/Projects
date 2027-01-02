<?php
/** Stand-in photos (Wikimedia Commons) used until the owner adds their own. */

defined( 'ABSPATH' ) || exit;

/** 'token' is the placeholder attachment ID in content/front-page.html. */
function dt_stock_photos(): array {
	$commons = 'https://commons.wikimedia.org/wiki/File:';
	return array(
		'hero'  => array( 'token' => 990001, 'alt' => 'Border collie sjedi na travi i gleda u stranu', 'by' => 'Joselodos', 'page' => $commons . 'Border_collie_sitting_on_the_grass.jpg', 'licence' => 'CC0', 'url' => 'https://creativecommons.org/publicdomain/zero/1.0/' ),
		'puppy' => array( 'token' => 990002, 'alt' => 'Bijelo-smeđe štene sjedi u travi', 'by' => 'Andrew Filer', 'page' => $commons . 'Red_and_white_dog_puppy_sitting_in_grass.jpg', 'licence' => 'CC BY-SA 2.0', 'url' => 'https://creativecommons.org/licenses/by-sa/2.0/' ),
		'walk'  => array( 'token' => 990003, 'alt' => 'Žena šeće crnog psa na povodcu kroz šumu', 'by' => 'Dennis Ludlow', 'page' => $commons . 'Girl_walking_dog_at_Lake_Johnson.jpg', 'licence' => 'CC BY-SA 4.0', 'url' => 'https://creativecommons.org/licenses/by-sa/4.0/' ),
		'leash' => array( 'token' => 990004, 'alt' => 'Australski ovčar na povodcu stoji uz vlasnika', 'by' => 'Mark Buckawicki', 'page' => $commons . 'Long_Haired_Australian_Cattle_Dog.jpg', 'licence' => 'CC0', 'url' => 'https://creativecommons.org/publicdomain/zero/1.0/' ),
	);
}

/** @return array<string,int> name => attachment ID */
function dt_import_stock_photos(): array {
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$ids = array();
	foreach ( dt_stock_photos() as $name => $photo ) {
		$upload = wp_upload_bits( "$name.webp", null, file_get_contents( __DIR__ . "/assets/photos/$name.webp" ) );
		if ( ! empty( $upload['error'] ) ) {
			continue;
		}
		$id = wp_insert_attachment( array( 'post_title' => $photo['alt'], 'post_mime_type' => 'image/webp' ), $upload['file'] );
		wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $upload['file'] ) );
		update_post_meta( $id, '_wp_attachment_image_alt', $photo['alt'] );
		$ids[ $name ] = $id;
	}
	update_option( 'dt_stock_photo_ids', $ids );
	return $ids;
}

/** Stand-ins still used in the given content. */
function dt_stock_photos_in( string $content ): array {
	$used = array();
	foreach ( (array) get_option( 'dt_stock_photo_ids', array() ) as $name => $id ) {
		if ( preg_match( "/wp-image-$id\b/", $content ) ) {
			$used[ $name ] = array( 'id' => $id ) + dt_stock_photos()[ $name ];
		}
	}
	return $used;
}

/** Attribution required by CC BY-SA. Disappears together with the photos. */
add_shortcode( 'trener_autori_fotografija', function () {
	if ( ! is_front_page() ) {
		return '';
	}
	$credits = array_map(
		fn( $photo ) => sprintf( '<a href="%s">%s</a> (<a href="%s">%s</a>)', esc_url( $photo['page'] ), esc_html( $photo['by'] ), esc_url( $photo['url'] ), esc_html( $photo['licence'] ) ),
		dt_stock_photos_in( (string) get_post_field( 'post_content', get_queried_object_id() ) )
	);
	return $credits ? '<span class="dt-credits">Fotografije, izrezane i smanjene: ' . implode( ', ', $credits ) . '.</span>' : '';
} );
