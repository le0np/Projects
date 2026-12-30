<?php
defined( 'ABSPATH' ) || exit;

add_action( 'wp_enqueue_scripts', function () {
	wp_enqueue_style( 'dog-trainer', get_stylesheet_uri(), array( 'astra-theme-css' ), (string) filemtime( __DIR__ . '/style.css' ) );
	// Buttons, prices and problems follow the heading font chosen in the Customizer.
	$font = astra_get_option( 'headings-font-family' );
	if ( $font && 'inherit' !== $font ) {
		wp_add_inline_style( 'dog-trainer', ':root{--dt-display:' . wp_strip_all_tags( str_replace( array( ';', '{', '}' ), '', $font ) ) . '}' );
	}
}, 20 );

// Browser tab icon until one is set in Settings > General.
add_action( 'wp_head', function () {
	if ( ! has_site_icon() ) {
		printf( '<link rel="icon" href="%s" type="image/svg+xml">' . "\n", esc_url( get_stylesheet_directory_uri() . '/assets/mark.svg' ) );
	}
} );

add_action( 'after_setup_theme', function () {
	add_theme_support( 'editor-styles' );
	add_editor_style( 'style.css' );
}, 20 );

// Offers the bundled fonts in Astra's typography settings. Their own names keep Astra from loading Google's copies.
add_filter( 'astra_system_fonts', function ( $fonts ) {
	$fonts['Baloo Local']  = array( 'fallback' => 'Arial, sans-serif', 'weights' => array( '400', '500', '600', '700', '800' ) );
	$fonts['Nunito Local'] = array( 'fallback' => 'Arial, sans-serif', 'weights' => array( '400', '500', '600', '700', '800' ) );
	return $fonts;
} );

// Astra asks Google for every font it does not know, including these two; their files are already here.
add_filter( 'astra_render_fonts', function ( $fonts ) {
	return array_filter( $fonts, fn( $name ) => ! str_contains( $name, 'Baloo Local' ) && ! str_contains( $name, 'Nunito Local' ), ARRAY_FILTER_USE_KEY );
} );

add_action( 'admin_notices', function () {
	if ( ! function_exists( 'dt_opt' ) ) {
		echo '<div class="notice notice-error"><p>Uključite i dodatak „Trener pasa: podaci i upiti“. Bez njega nema telefona, usluga ni obrasca.</p></div>';
	}
} );

/**
 * Starting values for Astra, written once on activation. Afterwards everything
 * is changed in Appearance > Customize and never overwritten.
 */
function dtt_setup_astra(): void {
	if ( get_option( 'dtt_astra_ready' ) ) {
		return;
	}
	// Leash leather, dark coat, sand: accent, hover, headings, text, page, soft section, dark section, lines, button on dark.
	$palette = array( '#7a4420', '#2b1d14', '#2b1d14', '#54463b', '#ffffff', '#f4eee6', '#2b1d14', '#dccfc0', '#e0a458' );

	$palettes = get_option( 'astra-color-palettes' ) ?: Astra_Global_Palette::get_default_color_palette();
	$palettes['currentPalette']        = 'palette_1';
	$palettes['palettes']['palette_1'] = $palette;
	update_option( 'astra-color-palettes', $palettes );

	$size  = fn( $desktop, $tablet, $mobile ) => array(
		'desktop' => $desktop, 'tablet' => $tablet, 'mobile' => $mobile,
		'desktop-unit' => 'px', 'tablet-unit' => 'px', 'mobile-unit' => 'px',
	);
	$round = array( 'top' => 6, 'right' => 6, 'bottom' => 6, 'left' => 6 );

	$header                                       = astra_get_option( 'header-desktop-items' );
	$header['primary']['primary_right']           = array( 'menu-1', 'html-1' );
	$footer                                       = astra_get_option( 'footer-desktop-items' );
	$footer['below']['below_1']                   = array( 'copyright' );
	$footer['below']['below_2']                   = array( 'menu' );

	$settings = array_merge( (array) get_option( 'astra-settings', array() ), array(
		'global-color-palette'      => array( 'palette' => $palette ),
		'site-content-width'        => 1240,
		'scroll-to-top-enable'      => false,
		'body-font-family'          => "'Nunito Local', Arial, sans-serif",
		'body-font-weight'          => '400',
		'font-size-body'            => $size( 17, 17, 17 ),
		'headings-font-family'      => "'Baloo Local', Arial, sans-serif",
		'headings-font-weight'      => '700',
		'font-size-h1'              => $size( 64, 50, 42 ),
		'font-size-h2'              => $size( 52, 42, 35 ),
		'font-size-site-title'      => $size( 22, 22, 20 ),
		'button-radius-fields'      => array( 'desktop' => $round, 'tablet' => $round, 'mobile' => $round, 'desktop-unit' => 'px', 'tablet-unit' => 'px', 'mobile-unit' => 'px' ),
		'header-desktop-items'      => $header,
		'header-html-1'             => '[trener_telefon]',
		'footer-desktop-items'      => $footer,
		'hbb-footer-column'         => '2',
		'hbb-footer-layout'         => array( 'desktop' => '2-equal', 'tablet' => '2-equal', 'mobile' => 'full' ),
		'footer-copyright-editor'   => '© [current_year] [site_title][trener_pravni_podaci][trener_autori_fotografija]',
		'footer-copyright-alignment' => array( 'desktop' => 'left', 'tablet' => 'left', 'mobile' => 'left' ),
		'footer-menu-alignment'     => array( 'desktop' => 'flex-end', 'tablet' => 'flex-end', 'mobile' => 'flex-start' ),
	) );
	// Marks a fresh install, so Astra does not switch on compatibility with its old versions.
	$settings += array( 'theme-auto-version' => ASTRA_THEME_VERSION );
	update_option( 'astra-settings', $settings );

	$menus     = array(
		'Glavni izbornik' => array( 'usluge' => 'Usluge i cijene', 'o-treneru' => 'O treneru', 'pitanja' => 'Česta pitanja', 'upit' => 'Upit' ),
		'Podnožje'        => array(),
	);
	$menu_ids  = array();
	foreach ( $menus as $name => $links ) {
		$menu = wp_get_nav_menu_object( $name );
		$id   = $menu ? $menu->term_id : wp_create_nav_menu( $name );
		if ( is_wp_error( $id ) ) {
			continue;
		}
		$menu_ids[ $name ] = $id;
		foreach ( $menu ? array() : $links as $anchor => $label ) {
			wp_update_nav_menu_item( $id, 0, array( 'menu-item-title' => $label, 'menu-item-url' => home_url( "/#$anchor" ), 'menu-item-status' => 'publish' ) );
		}
		$privacy = (int) get_option( 'wp_page_for_privacy_policy' );
		if ( ! $menu && ! $links && $privacy ) {
			wp_update_nav_menu_item( $id, 0, array( 'menu-item-object-id' => $privacy, 'menu-item-object' => 'page', 'menu-item-type' => 'post_type', 'menu-item-status' => 'publish' ) );
		}
	}
	$locations = (array) get_theme_mod( 'nav_menu_locations', array() );
	if ( isset( $menu_ids['Glavni izbornik'] ) ) {
		$locations['primary']     = $menu_ids['Glavni izbornik'];
		$locations['mobile_menu'] = $menu_ids['Glavni izbornik'];
	}
	if ( isset( $menu_ids['Podnožje'] ) ) {
		$locations['footer_menu'] = $menu_ids['Podnožje'];
	}
	set_theme_mod( 'nav_menu_locations', $locations );
	update_option( 'dtt_astra_ready', 1 );
}
add_action( 'after_switch_theme', 'dtt_setup_astra' );
