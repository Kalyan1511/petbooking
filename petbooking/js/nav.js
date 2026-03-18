// Nav scroll effect
window.addEventListener('scroll', () => {
  document.getElementById('navbar')?.classList.toggle('scrolled', window.scrollY > 20);
});

function toggleNav() {
  document.getElementById('navLinks')?.classList.toggle('open');
}
