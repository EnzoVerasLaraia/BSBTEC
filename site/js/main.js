/* ==========================================================================
   BSBtec Solar — Scripts compartilhados (todas as páginas)
   --------------------------------------------------------------------------
   1. Sombra do cabeçalho ao rolar
   2. Menu mobile (abrir/fechar, Esc, trava de rolagem)
   3. Barra de ação mobile (some quando o formulário está visível)
   4. Sub-navegação da página de soluções (item ativo)
   5. Ano atual no rodapé

   Cada bloco só roda se os elementos dele existirem na página.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. CABEÇALHO: mostra a linha inferior depois que a página rola
     ------------------------------------------------------------------------ */
  function initHeader() {
    var header = document.querySelector('[data-header]');
    if (!header) return;

    var ticking = false;

    function update() {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
      ticking = false;
    }

    // requestAnimationFrame evita recalcular a cada pixel rolado
    window.addEventListener('scroll', function () {
      if (!ticking) {
        window.requestAnimationFrame(update);
        ticking = true;
      }
    }, { passive: true });

    update();
  }


  /* ------------------------------------------------------------------------
     2. MENU MOBILE
     ------------------------------------------------------------------------ */
  function initMobileMenu() {
    var toggle = document.querySelector('[data-menu-toggle]');
    var menu = document.querySelector('[data-mobile-menu]');
    if (!toggle || !menu) return;

    var label = toggle.querySelector('.sr-only');
    var desktop = window.matchMedia('(min-width: 1024px)');

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open));
      if (label) label.textContent = open ? 'Fechar menu' : 'Abrir menu';

      menu.classList.toggle('is-open', open);
      // "inert" impede foco e clique nos links enquanto o menu está fechado
      menu.inert = !open;
      document.body.classList.toggle('is-locked', open);

      if (open) {
        var first = menu.querySelector('a');
        if (first) first.focus({ preventScroll: true });
      }
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    // Fecha ao escolher um link (inclusive âncoras da mesma página)
    menu.addEventListener('click', function (event) {
      if (event.target.closest('a')) setOpen(false);
    });

    // Fecha com Esc e devolve o foco ao botão
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menu.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });

    // Se a tela crescer até o layout desktop, o menu mobile fecha sozinho
    desktop.addEventListener('change', function (event) {
      if (event.matches) setOpen(false);
    });
  }


  /* ------------------------------------------------------------------------
     3. BARRA DE AÇÃO MOBILE
     Esconde a barra fixa quando a seção de contato está na tela,
     já que o formulário cumpre o mesmo papel.
     ------------------------------------------------------------------------ */
  function initActionBar() {
    var bar = document.querySelector('[data-actionbar]');
    var contact = document.getElementById('contato');
    if (!bar || !contact || !('IntersectionObserver' in window)) return;

    var observer = new IntersectionObserver(function (entries) {
      bar.classList.toggle('is-hidden', entries[0].isIntersecting);
    }, { threshold: 0.15 });

    observer.observe(contact);
  }


  /* ------------------------------------------------------------------------
     4. SUB-NAVEGAÇÃO (página de soluções)
     Destaca o atalho da solução que está no meio da tela.
     ------------------------------------------------------------------------ */
  function initSubnav() {
    var subnav = document.querySelector('[data-subnav]');
    if (!subnav || !('IntersectionObserver' in window)) return;

    var links = Array.prototype.slice.call(subnav.querySelectorAll('a[href^="#"]'));
    var byId = {};

    links.forEach(function (link) {
      byId[link.getAttribute('href').slice(1)] = link;
    });

    function activate(id) {
      links.forEach(function (link) {
        var active = link === byId[id];
        link.classList.toggle('is-active', active);
        if (active) {
          link.setAttribute('aria-current', 'true');
          // No celular, rola a lista para o atalho ativo ficar visível
          var list = link.closest('ul');
          if (list && list.scrollWidth > list.clientWidth) {
            list.scrollTo({
              left: link.parentElement.offsetLeft - list.offsetLeft - 16,
              behavior: 'smooth'
            });
          }
        } else {
          link.removeAttribute('aria-current');
        }
      });
    }

    // Faixa estreita no centro da tela: a seção que cruzar essa faixa é a ativa
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) activate(entry.target.id);
      });
    }, { rootMargin: '-45% 0px -50% 0px' });

    Object.keys(byId).forEach(function (id) {
      var section = document.getElementById(id);
      if (section) observer.observe(section);
    });
  }


  /* ------------------------------------------------------------------------
     5. ANO NO RODAPÉ
     ------------------------------------------------------------------------ */
  function initYear() {
    var year = String(new Date().getFullYear());
    document.querySelectorAll('[data-year]').forEach(function (el) {
      el.textContent = year;
    });
  }


  initHeader();
  initMobileMenu();
  initActionBar();
  initSubnav();
  initYear();
})();
