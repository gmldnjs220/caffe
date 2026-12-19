const { merge } = require('webpack-merge');
const common = require('./webpack.common.js');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = merge(common, {
  mode: 'production',
  plugins: [
    new HtmlWebpackPlugin({
      template: './review.html',
      filename: 'review.html',
      inject: false,
    }),
    // 각 HTML에 <script>를 직접 넣어두었으므로 자동 삽입(inject)은 끔
    new HtmlWebpackPlugin({
      template: './index.html',
      inject: false,
    }),
    ...['menu', 'order', 'about', 'notice', 'location', 'admin'].map((page) => new HtmlWebpackPlugin({
      template: `./${page}.html`,
      filename: `${page}.html`,
      inject: false,
    })),
    new HtmlWebpackPlugin({
      template: './login.html',
      filename: 'login.html',
      inject: false,
    }),
    new CopyPlugin({
      patterns: [
        { from: 'img', to: 'img' },
        { from: 'css', to: 'css' },
        { from: 'js/review-data.js', to: 'js/review-data.js' },
        { from: 'js/review.js', to: 'js/review.js' },
        { from: 'js/menu-data.js', to: 'js/menu-data.js' },
        { from: 'js/supabase-config.js', to: 'js/supabase-config.js' },
        { from: 'js/supabase-client.js', to: 'js/supabase-client.js' },
        { from: 'js/menu-api.js', to: 'js/menu-api.js' },
        { from: 'js/menu.js', to: 'js/menu.js' },
        { from: 'js/order.js', to: 'js/order.js' },
        { from: 'js/filter-arrows.js', to: 'js/filter-arrows.js' },
        { from: 'js/notice.js', to: 'js/notice.js' },
        { from: 'js/hours.js', to: 'js/hours.js' },
        { from: 'icon.svg', to: 'icon.svg' },
        { from: 'favicon.ico', to: 'favicon.ico' },
        { from: 'robots.txt', to: 'robots.txt' },
        { from: 'icon.png', to: 'icon.png' },
        { from: '404.html', to: '404.html' },
        { from: 'site.webmanifest', to: 'site.webmanifest' },
        { from: 'js/login.js', to: 'js/login.js' },
        { from: 'js/supabase.js', to: 'js/supabase.js' },
        { from: 'js/supabase-auth.js', to: 'js/supabase-auth.js' },
        { from: 'js/auth-nav.js', to: 'js/auth-nav.js' },
        { from: 'js/account-view.js', to: 'js/account-view.js' },
        { from: 'js/site-content.js', to: 'js/site-content.js' },
        { from: 'js/admin-edit.js', to: 'js/admin-edit.js' },
        { from: 'js/admin-page.js', to: 'js/admin-page.js' },
        { from: 'js/admin', to: 'js/admin' },
      ],
    }),
  ],
});
