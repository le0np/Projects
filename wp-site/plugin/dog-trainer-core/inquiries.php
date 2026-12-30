<?php
/** The inquiry form: rendering, validation, storage and the e-mail to the trainer. */

defined( 'ABSPATH' ) || exit;

add_action( 'init', function () {
	register_post_type( 'dt_inquiry', array(
		'labels'          => array(
			'name'               => 'Upiti',
			'singular_name'      => 'Upit',
			'edit_item'          => 'Upit',
			'not_found'          => 'Još nema upita.',
			'search_items'       => 'Traži upite',
		),
		'public'          => false,
		'show_ui'         => true,
		'menu_position'   => 3,
		'menu_icon'       => 'dashicons-email',
		'supports'        => array( 'title' ),
		// Inquiries hold personal data: administrators only, and none are created by hand.
		'capabilities'    => array_fill_keys(
			array( 'edit_post', 'read_post', 'delete_post', 'edit_posts', 'edit_others_posts', 'delete_posts', 'publish_posts', 'read_private_posts', 'delete_others_posts', 'delete_private_posts', 'delete_published_posts', 'edit_private_posts', 'edit_published_posts' ),
			'manage_options'
		) + array( 'create_posts' => 'do_not_allow' ),
		'map_meta_cap'    => false,
	) );
} );

function dt_inquiry_labels(): array {
	return array( 'name' => 'Ime', 'phone' => 'Telefon', 'email' => 'E-mail', 'dog' => 'Pas', 'topic' => 'Problem', 'message' => 'Poruka' );
}

/** Values and errors of a rejected submission, so the form can show them again. */
function dt_form_state( ?array $new = null ): array {
	static $state = array( 'values' => array(), 'errors' => array() );
	return $new ? $state = $new : $state;
}

function dt_validate_inquiry( array $post ): array {
	$values = array();
	foreach ( array_keys( dt_inquiry_labels() ) as $key ) {
		$raw            = is_string( $post[ "dt_$key" ] ?? null ) ? $post[ "dt_$key" ] : '';
		$values[ $key ] = mb_substr( 'message' === $key ? sanitize_textarea_field( $raw ) : sanitize_text_field( $raw ), 0, 'message' === $key ? 3000 : 150 );
	}
	$errors = array();
	if ( '' === $values['name'] ) {
		$errors['name'] = 'Upišite svoje ime.';
	}
	if ( '' === $values['phone'] && '' === $values['email'] ) {
		$errors['phone'] = 'Upišite telefon ili e-mail da vam se mogu javiti.';
	} elseif ( '' !== $values['phone'] && strlen( preg_replace( '/\D/', '', $values['phone'] ) ) < 6 ) {
		$errors['phone'] = 'Broj telefona je prekratak.';
	}
	if ( '' !== $values['email'] && ! is_email( $values['email'] ) ) {
		$errors['email'] = 'Provjerite e-mail adresu.';
	}
	if ( '' === $values['topic'] && '' === $values['message'] ) {
		$errors['message'] = 'Odaberite problem ili ga opišite u par riječi.';
	}
	return array( $values, $errors );
}

add_action( 'template_redirect', function () {
	// No nonce: visitors are anonymous, and a cached page would serve an expired one and lose the inquiry.
	if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) || ! isset( $_POST['dt_inquiry'] ) ) {
		return;
	}
	nocache_headers();
	$done = add_query_arg( 'poslano', '1', home_url( '/' ) ) . '#upit';

	// Hidden field that only bots fill in. They get the same answer as everyone else.
	if ( ! empty( $_POST['dt_website'] ) ) {
		wp_safe_redirect( $done, 303 );
		exit;
	}

	list( $values, $errors ) = dt_validate_inquiry( wp_unslash( $_POST ) );

	$limit_key = 'dt_limit_' . wp_hash( $_SERVER['REMOTE_ADDR'] ?? '' );
	$sent      = (int) get_transient( $limit_key );
	if ( ! $errors && $sent >= 10 ) {
		$errors['form'] = 'Previše upita u kratkom vremenu. Nazovite me ili pokušajte za sat vremena.';
	}

	if ( ! $errors ) {
		$id = wp_insert_post( wp_slash( array(
			'post_type'   => 'dt_inquiry',
			'post_status' => 'private',
			'post_title'  => $values['name'],
		) ) );
		if ( $id ) {
			set_transient( $limit_key, $sent + 1, HOUR_IN_SECONDS );
			foreach ( $values as $key => $value ) {
				update_post_meta( $id, "_dt_$key", wp_slash( $value ) );
			}
			update_post_meta( $id, '_dt_mailed', dt_mail_inquiry( $values ) ? '1' : '0' );
			wp_safe_redirect( $done, 303 );
			exit;
		}
		$errors['form'] = 'Upit nije spremljen. Nazovite me ili pokušajte ponovno.';
	}

	status_header( 422 );
	dt_form_state( array( 'values' => $values, 'errors' => $errors ) );
} );

function dt_mail_inquiry( array $values ): bool {
	$lines = array();
	foreach ( dt_inquiry_labels() as $key => $label ) {
		if ( '' !== $values[ $key ] ) {
			$lines[] = 'message' === $key ? "\n$label:\n{$values[$key]}" : "$label: {$values[$key]}";
		}
	}
	$headers = $values['email'] ? array( 'Reply-To: ' . $values['email'] ) : array();
	return wp_mail( dt_opt( 'email' ), 'Novi upit: ' . $values['name'], implode( "\n", $lines ), $headers );
}

function dt_render_form(): void {
	if ( isset( $_GET['poslano'] ) ) {
		echo '<div class="form-done" role="status"><h3>Upit je poslan</h3><p>Javit ću vam se na broj ili e-mail koji ste upisali. Ako je hitno, nazovite.</p></div>';
		return;
	}
	$state  = dt_form_state();
	$errors = $state['errors'];
	$value  = fn( $key ) => $state['values'][ $key ] ?? '';
	$topic  = $value( 'topic' ) ?: sanitize_text_field( wp_unslash( is_string( $_GET['problem'] ?? null ) ? $_GET['problem'] : '' ) );
	$error  = function ( $key ) use ( $errors ) {
		if ( isset( $errors[ $key ] ) ) {
			printf( '<p class="field-error" id="dt-%s-error">%s</p>', esc_attr( $key ), esc_html( $errors[ $key ] ) );
		}
	};
	$aria   = fn( $key ) => isset( $errors[ $key ] ) ? sprintf( ' aria-invalid="true" aria-describedby="dt-%s-error"', esc_attr( $key ) ) : '';
	$input  = function ( $key, $label, $type, $autocomplete, $required = false ) use ( $value, $error, $aria ) {
		printf(
			'<div class="field"><label for="dt-%1$s">%2$s</label><input id="dt-%1$s" name="dt_%1$s" type="%3$s" autocomplete="%4$s" maxlength="150" value="%5$s"%6$s%7$s>',
			esc_attr( $key ), esc_html( $label ), esc_attr( $type ), esc_attr( $autocomplete ), esc_attr( $value( $key ) ), $required ? ' required' : '', $aria( $key ) // phpcs:ignore
		);
		$error( $key );
		echo '</div>';
	};
	?>
	<form class="inquiry" method="post" action="<?php echo esc_url( home_url( '/#upit' ) ); ?>">
		<?php if ( $errors ) : ?>
			<p class="form-error" role="alert"><?php echo esc_html( $errors['form'] ?? 'Upit još nije poslan. Provjerite označena polja.' ); ?></p>
		<?php endif; ?>
		<input type="hidden" name="dt_inquiry" value="1">
		<div class="hp" aria-hidden="true"><label>Ne ispunjavajte <input name="dt_website" tabindex="-1" autocomplete="off"></label></div>
		<?php
		$input( 'name', 'Vaše ime', 'text', 'name', true );
		$input( 'phone', 'Telefon', 'tel', 'tel' );
		$input( 'email', 'E-mail (ako vam je draži od poziva)', 'email', 'email' );
		$input( 'dog', 'Pas: ime, pasmina i dob', 'text', 'off' );
		?>
		<div class="field wide">
			<label for="dt-topic">Što vas muči?</label>
			<select id="dt-topic" name="dt_topic">
				<option value="">Odaberite</option>
				<?php foreach ( array_merge( dt_problems(), array( 'Štene, tek krećemo', 'Nešto drugo' ) ) as $option ) : ?>
					<option<?php selected( $topic, $option ); ?>><?php echo esc_html( $option ); ?></option>
				<?php endforeach; ?>
			</select>
		</div>
		<div class="field wide">
			<label for="dt-message">Opišite kad se to događa</label>
			<textarea id="dt-message" name="dt_message" rows="4" maxlength="3000"<?php echo $aria( 'message' ); // phpcs:ignore ?>><?php echo esc_textarea( $value( 'message' ) ); ?></textarea>
			<?php $error( 'message' ); ?>
		</div>
		<div class="wide form-end">
			<button class="button button-bright" type="submit">Pošaljite upit</button>
			<?php $privacy = get_privacy_policy_url(); ?>
			<p>Podatke koristim samo da vam odgovorim.<?php if ( $privacy ) : ?> <a href="<?php echo esc_url( $privacy ); ?>">Zaštita privatnosti</a><?php endif; ?></p>
		</div>
	</form>
	<?php
}

/* Admin: list and detail view. */

add_filter( 'manage_dt_inquiry_posts_columns', fn() => array(
	'cb' => '<input type="checkbox">', 'title' => 'Ime', 'dt_contact' => 'Kontakt', 'dt_dog' => 'Pas', 'dt_topic' => 'Problem', 'date' => 'Datum',
) );

add_action( 'manage_dt_inquiry_posts_custom_column', function ( $column, $post_id ) {
	$meta = fn( $key ) => (string) get_post_meta( $post_id, "_dt_$key", true );
	if ( 'dt_contact' === $column ) {
		dt_contact_links( $meta( 'phone' ), $meta( 'email' ) );
		if ( '0' === $meta( 'mailed' ) ) {
			echo '<br><strong>E-mail obavijest nije poslana.</strong>';
		}
	} elseif ( in_array( $column, array( 'dt_dog', 'dt_topic' ), true ) ) {
		echo esc_html( $meta( substr( $column, 3 ) ) );
	}
}, 10, 2 );

function dt_contact_links( string $phone, string $email ): void {
	$links = array();
	if ( $phone ) {
		$links[] = sprintf( '<a href="%s">%s</a>', esc_url( dt_phone_href( $phone ), array( 'tel' ) ), esc_html( $phone ) );
	}
	if ( $email ) {
		$links[] = sprintf( '<a href="%s">%s</a>', esc_url( 'mailto:' . $email ), esc_html( $email ) );
	}
	echo implode( '<br>', $links ); // phpcs:ignore -- escaped above.
}

add_action( 'add_meta_boxes_dt_inquiry', function () {
	remove_meta_box( 'slugdiv', 'dt_inquiry', 'normal' );
	add_meta_box( 'dt_details', 'Podaci iz upita', function ( $post ) {
		echo '<table class="form-table">';
		foreach ( dt_inquiry_labels() as $key => $label ) {
			printf( '<tr><th>%s</th><td>%s</td></tr>', esc_html( $label ), nl2br( esc_html( get_post_meta( $post->ID, "_dt_$key", true ) ) ) );
		}
		echo '</table>';
	}, null, 'normal', 'high' );
} );
