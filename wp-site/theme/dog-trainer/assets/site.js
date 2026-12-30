// Choose the topic in place instead of reloading the page. Without JS the links still work.
const topic = document.querySelector('#dt-topic');
const contact = document.querySelector('#upit');

if (topic) {
	document.querySelectorAll('[data-topic]').forEach((link) => {
		link.addEventListener('click', (event) => {
			if (event.ctrlKey || event.metaKey || event.shiftKey) return;
			event.preventDefault();
			topic.value = link.dataset.topic;
			contact.scrollIntoView();
			document.querySelector('#dt-name').focus({ preventScroll: true });
		});
	});
}

// The phone bar steps aside while the hero buttons or the form are on screen.
const bar = document.querySelector('.call-bar');
const spots = [document.querySelector('.hero .actions'), contact].filter(Boolean);
if (bar && spots.length) {
	const visible = new Set();
	const observer = new IntersectionObserver((entries) => {
		entries.forEach((entry) => visible[entry.isIntersecting ? 'add' : 'delete'](entry.target));
		bar.classList.toggle('is-hidden', visible.size > 0);
	});
	spots.forEach((spot) => observer.observe(spot));
}
