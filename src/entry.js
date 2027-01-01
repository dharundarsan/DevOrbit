if (/^\/admin(?:\/|$)/.test(location.pathname)) {
  document.documentElement.style.backgroundColor = localStorage.adminTheme === 'light' ? '#f7f6fb' : '#101016';
  import('./admin/Admin.jsx');
} else {
  import('./main.jsx');
}
