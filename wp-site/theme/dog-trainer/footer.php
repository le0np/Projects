</main>
<footer class="site-footer">
	<div class="wrap">
		<div>
			<p><strong><?php bloginfo( 'name' ); ?></strong></p>
			<p><?php echo nl2br( esc_html( dt_opt( 'legal' ) ) ); ?></p>
		</div>
		<nav aria-label="Podnožje">
			<?php foreach ( array( 'instagram' => 'Instagram', 'facebook' => 'Facebook' ) as $key => $label ) : ?>
				<?php if ( dt_opt( $key ) ) : ?><a href="<?php echo esc_url( dt_opt( $key ) ); ?>"><?php echo esc_html( $label ); ?></a><?php endif; ?>
			<?php endforeach; ?>
			<?php the_privacy_policy_link(); ?>
		</nav>
		<?php if ( is_front_page() ) : ?><p class="credits"><?php echo wp_kses_post( dtt_photo_credits() ); ?></p><?php endif; ?>
	</div>
</footer>
<nav class="call-bar" aria-label="Brzi kontakt">
	<a class="button button-dark" href="<?php echo esc_url( dt_phone_href( dt_opt( 'phone' ) ) ); ?>">Nazovite</a>
	<a class="button button-line" href="<?php echo esc_url( home_url( '/#upit' ) ); ?>">Pošaljite upit</a>
</nav>
<?php wp_footer(); ?>
</body>
</html>
