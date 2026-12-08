export default {
  plugins: [{
    postcssPlugin: 'scalable-text',
    Declaration(declaration) {
      if (declaration.prop === 'font-size' || declaration.prop === 'font') {
        // Relative font sizes respect the reader's selected root size.
        declaration.value = declaration.value.replace(/(\d*\.?\d+)px\b/g, (_, px) => Number(px) / 16 + 'rem');
      }
    },
  }],
};
