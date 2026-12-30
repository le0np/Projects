<?php
/** Business details, edited in Appearance > Customize with a live preview. */

defined( 'ABSPATH' ) || exit;

/**
 * Every editable field: section, label, input type, default.
 * 'sample' marks invented defaults the owner has to replace before launch.
 */
function dt_fields(): array {
	return array(
		'phone'        => array( 'contact', 'Telefon', 'text', '091 000 0000', 'sample' => true ),
		'email'        => array( 'contact', 'E-mail na koji stižu upiti', 'email', 'info@example.com', 'sample' => true ),
		'area'         => array( 'contact', 'Gdje radite (npr. „u Osijeku i okolici“)', 'text', 'u Osijeku i okolici', 'sample' => true ),
		'hours'        => array( 'contact', 'Kad se javljate na telefon', 'text', 'Radnim danom od 9 do 19 h, subotom do 13 h', 'sample' => true ),
		'instagram'    => array( 'contact', 'Instagram (cijela adresa, nije obavezno)', 'url', '' ),
		'facebook'     => array( 'contact', 'Facebook (cijela adresa, nije obavezno)', 'url', '' ),
		'legal'        => array( 'contact', 'Podaci o obrtu ili tvrtki za dno stranice (naziv, sjedište, OIB)', 'textarea', '' ),
		'hero_title'   => array( 'home', 'Glavni naslov (iza njega se dodaje gdje radite)', 'text', 'Školovanje pasa' ),
		'hero_text'    => array( 'home', 'Tekst ispod naslova', 'textarea', 'Individualni treninzi kod vas doma, u dvorištu ili u parku. Opišite mi što se događa, a ja ću vam reći mogu li pomoći i koliko to košta.' ),
		'hero_image'   => array( 'home', 'Glavna fotografija (uspravna)', 'image', 0, 'sample' => true ),
		'problems'     => array( 'home', 'Česti problemi, svaki u svom retku', 'textarea', "Vuče na povodcu\nNe dolazi na poziv\nLaje na zvono i goste\nSkače na ljude\nReagira na druge pse\nGrize ruke i namještaj" ),
		'trainer_name' => array( 'about', 'Ime i prezime', 'text', 'Ime Prezime', 'sample' => true ),
		'about'        => array( 'about', 'O vama', 'textarea', "Ovdje ide kratka priča o vama: koliko dugo radite s psima, gdje ste se školovali i kojeg psa imate doma.\n\nDodajte i kako radite: čime nagrađujete psa, koju opremu koristite i što ne radite nikad.", 'sample' => true ),
		'about_image'  => array( 'about', 'Vaša fotografija s psom', 'image', 0, 'sample' => true ),
	);
}

function dt_opt( string $key ) {
	$value = get_option( "dt_$key", null );
	return null === $value ? dt_fields()[ $key ][3] : $value;
}

function dt_is_sample( string $key ): bool {
	$field = dt_fields()[ $key ];
	return ! empty( $field['sample'] ) && (string) dt_opt( $key ) === (string) $field[3];
}

/** Outlines sample data on the page, only for people who can change it. */
function dt_sample_class( string $key ): string {
	return dt_is_sample( $key ) && current_user_can( 'edit_theme_options' ) ? ' is-sample' : '';
}

/** Croatian numbers to the international form that tel: links need. */
function dt_phone_href( string $phone ): string {
	$digits = preg_replace( '/[^0-9+]/', '', $phone );
	if ( str_starts_with( $digits, '00' ) ) {
		$digits = '+' . substr( $digits, 2 );
	} elseif ( str_starts_with( $digits, '0' ) ) {
		$digits = '+385' . substr( $digits, 1 );
	}
	return 'tel:' . $digits;
}

/** @return string[] */
function dt_problems(): array {
	return array_values( array_filter( array_map( 'trim', explode( "\n", (string) dt_opt( 'problems' ) ) ) ) );
}

add_action( 'customize_register', function ( WP_Customize_Manager $customizer ) {
	$customizer->add_panel( 'dt', array( 'title' => 'Podaci o treneru', 'priority' => 1 ) );
	foreach ( array( 'contact' => 'Kontakt', 'home' => 'Naslovnica', 'about' => 'O treneru' ) as $id => $title ) {
		$customizer->add_section( "dt_$id", array( 'title' => $title, 'panel' => 'dt' ) );
	}
	$sanitizers = array(
		'text'     => 'sanitize_text_field',
		'textarea' => 'sanitize_textarea_field',
		'email'    => 'sanitize_email',
		'url'      => 'esc_url_raw',
		'image'    => 'absint',
	);
	foreach ( dt_fields() as $key => $field ) {
		list( $section, $label, $type, $default ) = $field;
		$customizer->add_setting( "dt_$key", array(
			'type'              => 'option',
			'default'           => $default,
			'sanitize_callback' => $sanitizers[ $type ],
		) );
		$args = array( 'label' => $label, 'section' => "dt_$section" );
		if ( 'image' === $type ) {
			$args['mime_type'] = 'image';
			$customizer->add_control( new WP_Customize_Media_Control( $customizer, "dt_$key", $args ) );
		} else {
			$customizer->add_control( "dt_$key", $args + array( 'type' => $type ) );
		}
	}
} );

/** What still has to be replaced before the site goes public. */
function dt_todo(): array {
	$todo = array();
	if ( 'Škola za pse Primjer' === get_bloginfo( 'name' ) ) {
		$todo[] = array( 'Naziv stranice', admin_url( 'options-general.php' ) );
	}
	foreach ( dt_fields() as $key => $field ) {
		if ( dt_is_sample( $key ) ) {
			$todo[] = array( $field[1], admin_url( 'customize.php?autofocus[control]=dt_' . $key ) );
		}
	}
	if ( '' === trim( (string) dt_opt( 'legal' ) ) ) {
		$todo[] = array( 'Podaci o obrtu ili tvrtki', admin_url( 'customize.php?autofocus[control]=dt_legal' ) );
	}
	$samples = get_posts( array( 'post_type' => array( 'dt_service', 'page' ), 'meta_key' => '_dt_sample', 'numberposts' => -1 ) );
	foreach ( $samples as $post ) {
		$todo[] = array( ( 'page' === $post->post_type ? 'Stranica: ' : 'Usluga i cijena: ' ) . $post->post_title, get_edit_post_link( $post->ID, 'raw' ) );
	}
	return $todo;
}

add_action( 'admin_notices', function () {
	if ( 'dashboard' !== get_current_screen()->id || ! current_user_can( 'edit_theme_options' ) ) {
		return;
	}
	$todo   = dt_todo();
	$hidden = ! get_option( 'blog_public' );
	if ( ! $todo && ! $hidden ) {
		return;
	}
	echo '<div class="notice notice-warning"><p><strong>Prije objave</strong></p>';
	if ( $todo ) {
		echo '<p>Ovo su još ogledni podaci. Kliknite i upišite svoje:</p><ul style="list-style:disc;padding-left:20px">';
		foreach ( $todo as list( $label, $url ) ) {
			printf( '<li><a href="%s">%s</a></li>', esc_url( $url ), esc_html( $label ) );
		}
		echo '</ul>';
	}
	if ( $hidden ) {
		printf(
			'<p>Stranica je skrivena od Googlea. Kad sve bude spremno, isključite tu opciju u <a href="%s">Postavke › Čitanje</a>.</p>',
			esc_url( admin_url( 'options-reading.php' ) )
		);
	}
	echo '</div>';
} );
