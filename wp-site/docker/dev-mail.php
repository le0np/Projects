<?php
// Local development only: send every e-mail to Mailpit.
add_action( 'phpmailer_init', function ( $mailer ) {
	$mailer->isSMTP();
	$mailer->Host        = 'mail';
	$mailer->Port        = 1025;
	$mailer->SMTPAuth    = false;
	$mailer->SMTPAutoTLS = false;
} );
add_filter( 'wp_mail_from', fn() => 'stranica@example.com' );
