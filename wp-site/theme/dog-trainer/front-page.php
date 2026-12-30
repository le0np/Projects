<?php
get_header();
$phone      = dt_opt( 'phone' );
$phone_href = dt_phone_href( $phone );
$services   = dt_items( 'dt_service' );
$reviews    = dt_items( 'dt_review' );
$problems   = dt_problems();
?>
<section class="hero on-green">
	<div class="hero-grid">
		<div class="hero-text">
			<h1><?php echo esc_html( dt_opt( 'hero_title' ) ); ?> <span class="<?php echo esc_attr( trim( dt_sample_class( 'area' ) ) ); ?>"><?php echo esc_html( dt_opt( 'area' ) ); ?></span></h1>
			<p><?php echo nl2br( esc_html( dt_opt( 'hero_text' ) ) ); ?></p>
			<div class="actions">
				<a class="button button-bright<?php echo esc_attr( dt_sample_class( 'phone' ) ); ?>" href="<?php echo esc_url( $phone_href ); ?>">Nazovite <?php echo esc_html( $phone ); ?></a>
				<a class="button button-line" href="#upit">Pošaljite upit</a>
			</div>
			<?php if ( dt_opt( 'hours' ) ) : ?>
				<p class="hours"><span class="<?php echo esc_attr( trim( dt_sample_class( 'hours' ) ) ); ?>"><?php echo esc_html( dt_opt( 'hours' ) ); ?></span></p>
			<?php endif; ?>
		</div>
		<div class="hero-photo">
			<?php
			dtt_photo( 'hero_image', 'hero.webp', 'Border collie sjedi na travi i gleda u stranu', 1100, 1650, array(
				'loading'       => 'eager',
				'fetchpriority' => 'high',
				'sizes'         => '(max-width: 900px) 100vw, 45vw',
			) + ( dt_opt( 'hero_image' ) ? array() : array(
				'srcset' => get_theme_file_uri( 'assets/img/hero-700.webp' ) . ' 700w, ' . get_theme_file_uri( 'assets/img/hero.webp' ) . ' 1100w',
			) ) );
			?>
		</div>
	</div>
</section>

<?php if ( $problems ) : ?>
<section class="section problems">
	<div class="wrap">
		<div>
			<h2>Što vas muči kod psa?</h2>
			<p>Odaberite problem i otvorit će se upit s već upisanom temom.</p>
		</div>
		<ul>
			<?php foreach ( $problems as $problem ) : ?>
				<li><a data-topic="<?php echo esc_attr( $problem ); ?>" href="<?php echo esc_url( add_query_arg( 'problem', rawurlencode( $problem ), home_url( '/' ) ) . '#upit' ); ?>"><?php echo esc_html( $problem ); ?></a></li>
			<?php endforeach; ?>
		</ul>
	</div>
</section>
<?php endif; ?>

<?php if ( $services ) : ?>
<section class="section services" id="usluge">
	<div class="wrap">
		<div>
			<h2>Usluge i cijene</h2>
			<ul>
				<?php
				foreach ( $services as $service ) :
					$sample = get_post_meta( $service->ID, '_dt_sample', true ) && current_user_can( 'edit_theme_options' );
					?>
					<li>
						<h3><?php echo esc_html( $service->post_title ); ?></h3>
						<p class="price"><span<?php echo $sample ? ' class="is-sample"' : ''; ?>><?php echo esc_html( get_post_meta( $service->ID, '_dt_price', true ) ); ?></span></p>
						<p class="about-service"><?php echo esc_html( $service->post_excerpt ); ?></p>
						<p class="duration"><?php echo esc_html( get_post_meta( $service->ID, '_dt_duration', true ) ); ?></p>
					</li>
				<?php endforeach; ?>
			</ul>
		</div>
		<div class="photo"><?php dtt_photo( '', 'puppy.webp', 'Bijelo-smeđe štene sjedi u travi', 1300, 881 ); ?></div>
	</div>
</section>
<?php endif; ?>

<section class="section steps">
	<div class="wrap">
		<div class="photo"><?php dtt_photo( '', 'walk.webp', 'Žena šeće crnog psa na povodcu kroz šumu', 1300, 865 ); ?></div>
		<div>
			<h2>Prvi trening, korak po korak</h2>
			<ol>
				<li><h3>Nazovete ili pošaljete upit</h3><p>Recite mi koliko je pas star, što radi i kad se to događa.</p></li>
				<li><h3>Dogovorimo termin i mjesto</h3><p>Najčešće kod vas doma ili ondje gdje problem nastaje.</p></li>
				<li><h3>Vježbamo zajedno</h3><p>Pokažem vam vježbu, a zatim je radite vi sa svojim psom.</p></li>
				<li><h3>Dobijete plan za doma</h3><p>Kratke vježbe za svaki dan, do idućeg treninga.</p></li>
			</ol>
		</div>
	</div>
</section>

<section class="section about" id="o-treneru">
	<div class="wrap">
		<div class="photo"><?php dtt_photo( 'about_image', 'leash.webp', 'Australski ovčar na povodcu stoji uz vlasnika', 1300, 867 ); ?></div>
		<div>
			<h2><span class="<?php echo esc_attr( trim( dt_sample_class( 'trainer_name' ) ) ); ?>"><?php echo esc_html( dt_opt( 'trainer_name' ) ); ?></span></h2>
			<div class="prose<?php echo esc_attr( dt_sample_class( 'about' ) ); ?>"><?php echo wp_kses_post( wpautop( esc_html( dt_opt( 'about' ) ) ) ); ?></div>
		</div>
	</div>
</section>

<?php if ( $reviews ) : ?>
<section class="section reviews">
	<div class="wrap">
		<h2>Iskustva klijenata</h2>
		<div class="list">
			<?php foreach ( $reviews as $review ) : ?>
				<blockquote><p><?php echo esc_html( $review->post_excerpt ); ?></p><footer><?php echo esc_html( $review->post_title ); ?></footer></blockquote>
			<?php endforeach; ?>
		</div>
	</div>
</section>
<?php endif; ?>

<?php
the_post();
if ( trim( get_the_content() ) ) :
	?>
<section class="section questions" id="pitanja">
	<div class="wrap">
		<h2>Česta pitanja</h2>
		<div><?php the_content(); ?></div>
	</div>
</section>
<?php endif; ?>

<section class="section contact on-green" id="upit">
	<div class="wrap">
		<div>
			<h2>Nazovite ili pošaljite upit</h2>
			<a class="big-phone<?php echo esc_attr( dt_sample_class( 'phone' ) ); ?>" href="<?php echo esc_url( $phone_href ); ?>"><?php echo esc_html( $phone ); ?></a>
			<dl>
				<?php if ( dt_opt( 'hours' ) ) : ?><div><dt>Javljam se</dt><dd><?php echo esc_html( dt_opt( 'hours' ) ); ?></dd></div><?php endif; ?>
				<div><dt>E-mail</dt><dd><a class="<?php echo esc_attr( trim( dt_sample_class( 'email' ) ) ); ?>" href="<?php echo esc_url( 'mailto:' . dt_opt( 'email' ) ); ?>"><?php echo esc_html( dt_opt( 'email' ) ); ?></a></dd></div>
				<div><dt>Radim</dt><dd><?php echo esc_html( dt_opt( 'area' ) ); ?></dd></div>
			</dl>
		</div>
		<div><?php dt_render_form(); ?></div>
	</div>
</section>
<?php
get_footer();
