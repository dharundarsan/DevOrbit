if (/^\/admin(?:\/|$)/.test(location.pathname)) {
  import('./admin/Admin.jsx');
} else {
  import('./main.jsx');
}
