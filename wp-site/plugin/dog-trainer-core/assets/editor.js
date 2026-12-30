// Data blocks show their real output in the editor; the data itself is edited elsewhere in wp-admin.
( ( { blocks, element, blockEditor, serverSideRender } ) => {
	const ServerSideRender = serverSideRender.default || serverSideRender;
	window.dogTrainerBlocks.forEach( ( { name, title, icon } ) => {
		const type = 'dog-trainer/' + name;
		blocks.registerBlockType( type, {
			apiVersion: 3,
			title,
			icon,
			category: 'widgets',
			supports: { html: false },
			edit: () => element.createElement(
				'div',
				blockEditor.useBlockProps(),
				// inert: links and form fields inside the preview must not react.
				element.createElement( 'div', { inert: 'true' }, element.createElement( ServerSideRender, {
					block: type,
					EmptyResponsePlaceholder: () => element.createElement( 'p', null, title + ': pojavit će se kad dodate prvi unos.' ),
				} ) )
			),
			save: () => null,
		} );
	} );
} )( window.wp );
