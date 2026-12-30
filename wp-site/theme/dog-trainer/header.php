<!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#17452b">
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<a class="skip" href="#sadrzaj">Preskoči na sadržaj</a>
<header class="site-header">
	<div class="wrap">
		<a class="brand" href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php bloginfo( 'name' ); ?></a>
		<nav aria-label="Glavni izbornik">
			<?php foreach ( array( 'usluge' => 'Usluge i cijene', 'o-treneru' => 'O treneru', 'pitanja' => 'Česta pitanja', 'upit' => 'Upit' ) as $id => $label ) : ?>
				<a href="<?php echo esc_url( home_url( "/#$id" ) ); ?>"><?php echo esc_html( $label ); ?></a>
			<?php endforeach; ?>
		</nav>
		<a class="button button-dark<?php echo esc_attr( dt_sample_class( 'phone' ) ); ?>" href="<?php echo esc_url( dt_phone_href( dt_opt( 'phone' ) ) ); ?>"><?php echo esc_html( dt_opt( 'phone' ) ); ?></a>
	</div>
</header>
<main id="sadrzaj">
