<?php
/** First-run content, so the page is complete right after activation. Runs once. */

defined( 'ABSPATH' ) || exit;

function dt_seed(): void {
	if ( get_option( 'dt_seeded' ) ) {
		return;
	}
	$services = array(
		array( 'Prvi trening i procjena', 'Dolazim k vama, gledam psa u njegovu okruženju i dobijete plan vježbi za prva dva tjedna.', '40 €', '90 min' ),
		array( 'Individualni trening', 'Radimo na jednom problemu, na mjestu gdje se stvarno događa.', '35 €', '60 min' ),
		array( 'Paket od 5 treninga', 'Za navike koje traže više tjedana, poput povlačenja na povodcu ili dolaska na poziv.', '160 €', '5 × 60 min' ),
		array( 'Štene u kući', 'Obavljanje nužde, grickanje, ostajanje samo i prvi izlasci. Za štence do 5 mjeseci.', '40 €', '90 min' ),
	);
	foreach ( $services as $order => list( $title, $text, $price, $duration ) ) {
		wp_insert_post( array(
			'post_type'    => 'dt_service',
			'post_status'  => 'publish',
			'post_title'   => $title,
			'post_excerpt' => $text,
			'menu_order'   => $order,
			'meta_input'   => array( '_dt_price' => $price, '_dt_duration' => $duration, '_dt_sample' => 1 ),
		) );
	}

	$questions = array(
		'Je li moj pas prestar za školovanje?'     => 'Nije. Odrasli psi uče jednako dobro, samo stare navike traže više ponavljanja.',
		'Moram li ja biti na treningu?'            => 'Da. Pas živi s vama, pa vježbamo zajedno. Većinu treninga vodite vi, a ja vas ispravljam.',
		'Što trebam pripremiti?'                   => 'Povodac, ogrlicu ili prsluk koji pas već nosi i sitne poslastice koje voli.',
		'Što ako moram otkazati?'                  => 'Javite se dan ranije i dogovorit ćemo drugi termin.',
	);
	$content = '';
	foreach ( $questions as $question => $answer ) {
		$content .= "<!-- wp:details -->\n<details class=\"wp-block-details\"><summary>$question</summary><!-- wp:paragraph -->\n<p>$answer</p>\n<!-- /wp:paragraph --></details>\n<!-- /wp:details -->\n\n";
	}
	$front = wp_insert_post( array(
		'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Naslovnica (česta pitanja)', 'post_name' => 'naslovnica',
		'post_content' => $content, 'meta_input' => array( '_dt_sample' => 1 ),
	) );
	if ( 'posts' === get_option( 'show_on_front' ) ) {
		update_option( 'page_on_front', $front );
		update_option( 'show_on_front', 'page' );
	}

	if ( ! get_privacy_policy_url() ) {
		$paragraphs = array(
			'Kad pošaljete upit preko ove stranice, spremaju se podaci koje ste upisali: ime, telefon ili e-mail, podaci o psu i vaša poruka. Koriste se samo da vam se javim i dogovorimo trening.',
			'Podatke ne prodajem i ne šaljem nikome u marketinške svrhe. Upiti se čuvaju na poslužitelju stranice i u mojoj e-pošti dok su potrebni za dogovor, a zatim se brišu.',
			'Od mene možete zatražiti uvid u svoje podatke, ispravak ili brisanje. Kontakt je na dnu stranice. Ako mislite da se podaci ne koriste ispravno, možete se obratiti Agenciji za zaštitu osobnih podataka (azop.hr).',
		);
		$privacy = wp_insert_post( array(
			'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Zaštita privatnosti', 'post_name' => 'privatnost',
			'post_content' => implode( "\n\n", array_map( fn( $p ) => "<!-- wp:paragraph -->\n<p>$p</p>\n<!-- /wp:paragraph -->", $paragraphs ) ),
			'meta_input'   => array( '_dt_sample' => 1 ),
		) );
		update_option( 'wp_page_for_privacy_policy', $privacy );
	}

	// Hidden from search engines until the sample details are replaced (see the admin notice).
	update_option( 'blog_public', 0 );
	update_option( 'dt_seeded', 1 );
}
