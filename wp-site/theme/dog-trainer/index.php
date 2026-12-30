<?php get_header(); ?>
<div class="wrap section page-body">
	<?php if ( is_404() ) : ?>
		<h1>Ove stranice nema</h1>
		<div class="prose"><p>Adresa je možda pogrešno upisana ili je stranica maknuta.</p></div>
		<a class="button button-dark" href="<?php echo esc_url( home_url( '/' ) ); ?>">Otvorite naslovnicu</a>
	<?php else : ?>
		<?php while ( have_posts() ) : the_post(); ?>
			<h1><?php the_title(); ?></h1>
			<div class="prose"><?php the_content(); ?></div>
		<?php endwhile; ?>
	<?php endif; ?>
</div>
<?php get_footer(); ?>
