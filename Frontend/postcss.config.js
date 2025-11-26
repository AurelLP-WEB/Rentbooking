// postcss.config.js
module.exports = {
  plugins: [
    require('tailwindcss')(),
    require('autoprefixer')(),
    require('postcss-import')(),
    require('postcss-nested')(),
    require('postcss-custom-properties')({
      preserve: false
    }),
    require('postcss-preset-env')({
      stage: 2,
      features: {
        'custom-properties': true,
        'custom-media-queries': true,
        'custom-selectors': true,
        'nesting-rules': true
      }
    }),
    ...(process.env.NODE_ENV === 'production' ? [
      require('cssnano')({
        preset: ['default', {
          discardComments: {
            removeAll: false,
          },
          normalizeWhitespace: true,
          mergeRules: true,
          reduceIdents: false,
          calc: false,
        }]
      }),
      require('@fullhuman/postcss-purgecss')({
        content: [
          './src/**/*.{js,jsx,ts,tsx}',
          './public/index.html',
        ],
        defaultExtractor: content => content.match(/[^<>"'`\s]*[^<>"'`\s:]/g) || [],

        safelist: {
          standard: [
            /^react-/,
            /^leaflet-/,
            /^rc-/,
            /^toast-/,
            /^modal-/,
            'active',
            'focus',
            'hover',
            'disabled'
          ],
          deep: [
            /react-datepicker/,
            /react-big-calendar/,
            /leaflet/,
            /recharts/,
            /toast/
          ],
          greedy: [
            /data-theme/,
            /aria-/,
            /role=/
          ]
        }
      })
    ] : [
      require('postcss-reporter')({
        clearReportedMessages: true,
        throwError: false
      })
    ]),
    ...(process.env.REACT_APP_RTL === 'true' ? [
      require('postcss-rtl')()
    ] : [])
  ]
};
