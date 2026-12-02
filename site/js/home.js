/* ==========================================================================
   BSBtec Solar — Scripts da página inicial
   --------------------------------------------------------------------------
   1. Configurações (WhatsApp, simulador, localização)
   2. Vídeo do hero (fallback e movimento reduzido)
   3. Widget "o sol em Brasília agora"
   4. Abas de segmentos (teclado acessível, sem rotação automática)
   5. Simulador de economia
   6. Vídeos de clientes do Instagram (janela com o vídeo)
   7. Formulário de contato → WhatsApp
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. CONFIGURAÇÕES
     Altere aqui os valores de negócio, sem mexer no resto do código.
     ------------------------------------------------------------------------ */
  var CONFIG = {
    whatsapp: '5561999898747',       // DDI + DDD + número, só dígitos

    simulador: {
      min: 100,                      // valor mínimo do slider (R$)
      max: 5000,                     // valor máximo do slider (R$)
      inicial: 450,                  // valor exibido ao abrir a página
      reducaoMaxima: 0.95,           // "até 95%" de redução na conta
      anos: 25                       // horizonte do cálculo de longo prazo
    },

    // Centro de Brasília, para o cálculo de nascer e pôr do sol
    local: {
      latitude: -15.7939,
      longitude: -47.8828,
      fusoHoras: -3                  // Brasília não tem horário de verão desde 2019
    }
  };

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Formatadores de moeda e número no padrão brasileiro
  var brl = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0
  });
  var inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

  // Mantém só os dígitos de um texto e devolve como número
  function onlyNumber(text) {
    var digits = String(text).replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }


  /* ------------------------------------------------------------------------
     2. VÍDEO DO HERO
     ------------------------------------------------------------------------ */
  function initHeroVideo() {
    var video = document.querySelector('[data-hero-video]');
    if (!video) return;

    // Se o arquivo não existir, remove o vídeo e fica o fundo em CSS
    var source = video.querySelector('source');
    if (source) {
      source.addEventListener('error', function () {
        var frame = video.closest('.hero__frame');
        if (frame) frame.classList.add('no-video');
        video.remove();
      });
    }

    // Quem prefere menos movimento vê o primeiro quadro parado
    if (prefersReducedMotion) {
      video.removeAttribute('autoplay');
      video.pause();
    }
  }


  /* ------------------------------------------------------------------------
     3. O SOL EM BRASÍLIA AGORA
     Calcula nascer e pôr do sol com as equações simplificadas da NOAA
     (precisão de poucos minutos, suficiente para o widget) e posiciona o
     sol no arco conforme a hora atual em Brasília.
     ------------------------------------------------------------------------ */
  function initSunPath() {
    var root = document.querySelector('[data-sunpath]');
    if (!root) return;

    var els = {
      clock: root.querySelector('[data-sun-clock]'),
      status: root.querySelector('[data-sun-status]'),
      rise: root.querySelector('[data-sun-rise]'),
      set: root.querySelector('[data-sun-set]'),
      progress: root.querySelector('[data-sun-progress]'),
      dot: root.querySelector('[data-sun-dot]'),
      glow: root.querySelector('[data-sun-glow]')
    };

    var RAD = Math.PI / 180;
    var HOUR = 3600000;
    var local = CONFIG.local;

    // Data (ano, mês, dia) no fuso de Brasília, independente do fuso do visitante
    function brasiliaDate(date) {
      var shifted = new Date(date.getTime() + local.fusoHoras * HOUR);
      return {
        y: shifted.getUTCFullYear(),
        m: shifted.getUTCMonth(),
        d: shifted.getUTCDate()
      };
    }

    // "HH:MM" no horário de Brasília
    function formatTime(date) {
      var shifted = new Date(date.getTime() + local.fusoHoras * HOUR);
      var h = String(shifted.getUTCHours()).padStart(2, '0');
      var m = String(shifted.getUTCMinutes()).padStart(2, '0');
      return h + ':' + m;
    }

    // Nascer e pôr do sol de um dia (y, m, d) como objetos Date
    function sunTimes(y, m, d) {
      var dayStart = Date.UTC(y, m, d);
      var dayOfYear = Math.round((dayStart - Date.UTC(y, 0, 1)) / 86400000) + 1;
      var isLeap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
      var gamma = (2 * Math.PI / (isLeap ? 366 : 365)) * (dayOfYear - 1);

      // Equação do tempo (minutos) e declinação solar (radianos)
      var eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma)
        - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
      var decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma)
        - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma)
        - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);

      // Ângulo horário do nascer/pôr (90,833° inclui refração atmosférica)
      var lat = local.latitude * RAD;
      var cosHa = Math.cos(90.833 * RAD) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl);
      var ha = Math.acos(clamp(cosHa, -1, 1)) / RAD;

      // Minutos desde 00:00 UTC
      var riseMin = 720 - 4 * (local.longitude + ha) - eqTime;
      var setMin = 720 - 4 * (local.longitude - ha) - eqTime;

      return {
        rise: new Date(dayStart + riseMin * 60000),
        set: new Date(dayStart + setMin * 60000)
      };
    }

    // Frase de acordo com o momento do dia (0 = nascer, 1 = pôr)
    function dayMessage(p) {
      if (p < 0.2) return 'Manhã em Brasília: os painéis já começaram a gerar.';
      if (p < 0.4) return 'Os painéis estão gerando energia agora.';
      if (p < 0.6) return 'Sol alto: horário de pico de geração.';
      if (p < 0.85) return 'Os painéis estão gerando energia agora.';
      return 'Fim de tarde: últimas horas de geração do dia.';
    }

    // Move o sol para a posição p (0 a 1) ao longo do arco
    function placeSun(p) {
      var length = els.progress.getTotalLength();
      var point = els.progress.getPointAtLength(length * p);
      [els.dot, els.glow].forEach(function (circle) {
        circle.setAttribute('cx', point.x.toFixed(1));
        circle.setAttribute('cy', point.y.toFixed(1));
      });
      els.progress.setAttribute('stroke-dasharray', (p * 100).toFixed(2) + ' 100');
    }

    function update() {
      var now = new Date();
      var today = brasiliaDate(now);
      var times = sunTimes(today.y, today.m, today.d);

      els.clock.textContent = formatTime(now);
      els.rise.textContent = formatTime(times.rise);
      els.set.textContent = formatTime(times.set);

      if (now < times.rise) {
        // Madrugada: o sol ainda vai nascer hoje
        root.classList.add('is-night');
        placeSun(0);
        els.status.textContent = 'Os painéis descansam. O sol nasce às ' + formatTime(times.rise) + '.';
      } else if (now > times.set) {
        // Noite: mostra o nascer de amanhã
        var tomorrow = sunTimes(today.y, today.m, today.d + 1);
        root.classList.add('is-night');
        placeSun(0);
        els.status.textContent = 'Os painéis descansam. Amanhã o sol nasce às ' + formatTime(tomorrow.rise) + '.';
      } else {
        var progress = (now - times.rise) / (times.set - times.rise);
        root.classList.remove('is-night');
        placeSun(progress);
        els.status.textContent = dayMessage(progress);
      }
    }

    update();

    // Atualiza a cada minuto, só quando a aba está visível
    setInterval(function () {
      if (!document.hidden) update();
    }, 60000);
  }


  /* ------------------------------------------------------------------------
     4. ABAS DE SEGMENTOS
     Padrão WAI-ARIA: setas trocam a aba, Home/End vão para a primeira/última.
     ------------------------------------------------------------------------ */
  function initTabs() {
    var tablist = document.querySelector('[data-tabs]');
    if (!tablist) return;

    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));

    function select(tab, moveFocus) {
      tabs.forEach(function (item) {
        var selected = item === tab;
        var panel = document.getElementById(item.getAttribute('aria-controls'));

        item.setAttribute('aria-selected', String(selected));
        item.tabIndex = selected ? 0 : -1;
        if (panel) panel.hidden = !selected;
      });

      if (moveFocus) tab.focus();
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () {
        select(tab, false);
      });

      tab.addEventListener('keydown', function (event) {
        var next = null;

        switch (event.key) {
          case 'ArrowRight':
          case 'ArrowDown':
            next = tabs[(index + 1) % tabs.length];
            break;
          case 'ArrowLeft':
          case 'ArrowUp':
            next = tabs[(index - 1 + tabs.length) % tabs.length];
            break;
          case 'Home':
            next = tabs[0];
            break;
          case 'End':
            next = tabs[tabs.length - 1];
            break;
        }

        if (next) {
          event.preventDefault();
          select(next, true);
        }
      });
    });
  }


  /* ------------------------------------------------------------------------
     5. SIMULADOR DE ECONOMIA
     ------------------------------------------------------------------------ */
  function initSimulator() {
    var root = document.querySelector('[data-sim]');
    if (!root) return;

    var cfg = CONFIG.simulador;
    var els = {
      input: root.querySelector('[data-sim-input]'),
      range: root.querySelector('[data-sim-range]'),
      month: root.querySelector('[data-sim-month]'),
      year: root.querySelector('[data-sim-year]'),
      total: root.querySelector('[data-sim-total]'),
      now: root.querySelector('[data-sim-now]'),
      after: root.querySelector('[data-sim-after]'),
      barNow: root.querySelector('[data-sim-bar-now]'),
      barAfter: root.querySelector('[data-sim-bar-after]'),
      live: root.querySelector('[data-sim-live]'),
      cta: root.querySelector('[data-sim-cta]')
    };

    var current = cfg.inicial;
    var liveTimer;

    // Recalcula e exibe todos os resultados para o valor da conta
    function render(conta) {
      current = conta;

      var mensal = conta * cfg.reducaoMaxima;
      var restante = conta - mensal;

      els.month.textContent = brl.format(mensal);
      els.year.textContent = brl.format(mensal * 12);
      els.total.textContent = brl.format(mensal * 12 * cfg.anos);
      els.now.textContent = brl.format(conta);
      els.after.textContent = brl.format(restante);

      // Barras proporcionais ao valor máximo do slider (sempre visíveis)
      var scaleNow = Math.max(Math.min(conta / cfg.max, 1), 0.04);
      var scaleAfter = Math.max(scaleNow * (1 - cfg.reducaoMaxima), 0.012);
      els.barNow.style.setProperty('--scale', scaleNow.toFixed(3));
      els.barAfter.style.setProperty('--scale', scaleAfter.toFixed(3));

      // Preenchimento laranja do slider até o ponto atual
      var fill = (clamp(conta, cfg.min, cfg.max) - cfg.min) / (cfg.max - cfg.min) * 100;
      els.range.style.setProperty('--fill', fill.toFixed(1) + '%');

      // Leitores de tela ouvem o resultado só quando o usuário para de mexer
      clearTimeout(liveTimer);
      liveTimer = setTimeout(function () {
        els.live.textContent = 'Economia estimada de até ' + brl.format(mensal) + ' por mês.';
      }, 700);
    }

    // Digitação no campo grande
    els.input.addEventListener('input', function () {
      var value = Math.min(onlyNumber(els.input.value), 999999);
      els.input.value = value ? inteiro.format(value) : '';
      els.range.value = clamp(value, cfg.min, cfg.max);
      render(value);
    });

    // Ao sair do campo, garante o valor mínimo
    els.input.addEventListener('blur', function () {
      if (current < cfg.min) {
        els.input.value = inteiro.format(cfg.min);
        els.range.value = cfg.min;
        render(cfg.min);
      }
    });

    // Arrastar o slider atualiza o campo
    els.range.addEventListener('input', function () {
      var value = parseInt(els.range.value, 10);
      els.input.value = inteiro.format(value);
      render(value);
    });

    // "Quero esse projeto": leva o valor para o formulário de contato
    els.cta.addEventListener('click', function () {
      var contaField = document.getElementById('f-conta');
      var nameField = document.getElementById('f-nome');
      var contact = document.getElementById('contato');

      if (contaField) contaField.value = brl.format(Math.max(current, cfg.min));
      if (contact) contact.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      if (nameField) nameField.focus({ preventScroll: true });
    });

    els.input.value = inteiro.format(cfg.inicial);
    els.range.min = cfg.min;
    els.range.max = cfg.max;
    els.range.value = cfg.inicial;
    render(cfg.inicial);
  }


  /* ------------------------------------------------------------------------
     6. VÍDEOS DE CLIENTES (INSTAGRAM)
     Link de vídeo (/reel/, /p/ ou /tv/) → abre numa janela dentro do site.
     Outro link (ex.: perfil) → abre o Instagram numa nova aba.
     ------------------------------------------------------------------------ */
  function initReels() {
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-reel]'));
    var dialog = document.querySelector('[data-reel-dialog]');
    if (!cards.length) return;

    // Converte o link do post no endereço de incorporação do Instagram
    function embedUrl(href) {
      var match = href.match(/instagram\.com\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/i);
      if (!match) return null;
      var type = match[1].toLowerCase() === 'reels' ? 'reel' : match[1].toLowerCase();
      return 'https://www.instagram.com/' + type + '/' + match[2] + '/embed/';
    }

    var canUseDialog = dialog && typeof dialog.showModal === 'function';
    var frame = dialog && dialog.querySelector('[data-reel-frame]');
    var link = dialog && dialog.querySelector('[data-reel-link]');
    var lastTrigger = null;

    cards.forEach(function (card) {
      var title = card.querySelector('.reel__meta b');
      var titleText = title ? title.textContent.trim() : 'vídeo do cliente';
      var embed = embedUrl(card.href);

      // Rótulo acessível que diz o que acontece ao clicar
      card.setAttribute('aria-label', embed
        ? 'Assistir vídeo: ' + titleText
        : 'Ver ' + titleText + ' no Instagram (abre em nova aba)');

      // Capa opcional (data-capa). Se a imagem falhar, fica a textura padrão
      var cover = card.getAttribute('data-capa');
      if (cover) {
        var img = document.createElement('img');
        img.className = 'reel__cover';
        img.src = cover;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('error', function () { img.remove(); });
        card.querySelector('.reel__placeholder').after(img);
      }

      if (!embed || !canUseDialog) return;

      card.addEventListener('click', function (event) {
        // Ctrl/Cmd + clique continua abrindo em nova aba normalmente
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();

        lastTrigger = card;
        frame.src = embed;
        frame.title = 'Vídeo do Instagram: ' + titleText;
        link.href = card.href;
        dialog.showModal();
        document.body.classList.add('is-locked');
      });
    });

    if (!canUseDialog) return;

    // Fecha com animação curta de saída (ou na hora, com movimento reduzido)
    function closeDialog() {
      if (!dialog.open) return;
      if (prefersReducedMotion) {
        dialog.close();
        return;
      }

      dialog.classList.add('is-closing');
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        dialog.classList.remove('is-closing');
        dialog.close();
      }
      dialog.addEventListener('animationend', finish, { once: true });
      setTimeout(finish, 260); // garantia caso o evento não dispare
    }

    dialog.querySelector('[data-reel-close]').addEventListener('click', closeDialog);

    // Clique fora do vídeo (no fundo escurecido) fecha
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) closeDialog();
    });

    // Esc passa pela mesma animação de saída
    dialog.addEventListener('cancel', function (event) {
      event.preventDefault();
      closeDialog();
    });

    // Ao fechar: para o vídeo, libera a rolagem e devolve o foco ao card
    dialog.addEventListener('close', function () {
      frame.src = 'about:blank';
      document.body.classList.remove('is-locked');
      if (lastTrigger) lastTrigger.focus({ preventScroll: true });
    });
  }


  /* ------------------------------------------------------------------------
     7. FORMULÁRIO DE CONTATO → WHATSAPP
     ------------------------------------------------------------------------ */
  function initContactForm() {
    var form = document.querySelector('[data-contact-form]');
    if (!form) return;

    var fields = {
      nome: form.elements.nome,
      whatsapp: form.elements.whatsapp,
      conta: form.elements.conta,
      tipo: form.elements.tipo
    };
    var success = form.querySelector('[data-form-success]');

    /* --- Máscaras de digitação ------------------------------------------- */

    // (61) 99999-9999 ou (61) 3333-3333
    function maskPhone(value) {
      var d = value.replace(/\D/g, '').slice(0, 11);
      if (!d) return '';
      if (d.length < 3) return '(' + d;

      var rest = d.slice(2);
      var out = '(' + d.slice(0, 2) + ') ';
      if (rest.length > 8) return out + rest.slice(0, 5) + '-' + rest.slice(5);
      if (rest.length > 4) return out + rest.slice(0, 4) + '-' + rest.slice(4);
      return out + rest;
    }

    function maskMoney(value) {
      var n = Math.min(onlyNumber(value), 999999);
      return n ? brl.format(n) : '';
    }

    // Aplica a máscara ao digitar, mas não ao apagar (senão o "-" ou ")" travaria)
    function bindMask(input, mask) {
      input.addEventListener('input', function (event) {
        if (event.inputType && event.inputType.indexOf('delete') === 0) return;
        input.value = mask(input.value);
      });
      input.addEventListener('blur', function () {
        input.value = mask(input.value);
      });
    }

    bindMask(fields.whatsapp, maskPhone);
    bindMask(fields.conta, maskMoney);

    /* --- Pré-seleção do tipo de projeto ---------------------------------- */

    function selectSegment(value) {
      var exists = Array.prototype.some.call(fields.tipo.options, function (option) {
        return option.value === value;
      });
      if (exists) fields.tipo.value = value;
    }

    // Vindo da página de soluções: index.html?segmento=rural#contato
    var params = new URLSearchParams(window.location.search);
    if (params.get('segmento')) selectSegment(params.get('segmento'));

    // Botões das abas ("Quero para minha casa" etc.)
    document.querySelectorAll('[data-segmento]').forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        selectSegment(trigger.getAttribute('data-segmento'));
      });
    });

    /* --- Validação ------------------------------------------------------- */

    function setError(name, message) {
      var input = fields[name];
      var box = form.querySelector('[data-error-for="' + name + '"]');
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (box) box.textContent = message || '';
    }

    function validate() {
      var errors = {};
      if (fields.nome.value.trim().length < 2) {
        errors.nome = 'Informe seu nome para sabermos como te chamar.';
      }
      var phoneDigits = fields.whatsapp.value.replace(/\D/g, '');
      if (phoneDigits.length < 10 || phoneDigits.length > 11) {
        errors.whatsapp = 'Informe o WhatsApp com DDD, por exemplo (61) 90000-0000.';
      }

      setError('nome', errors.nome);
      setError('whatsapp', errors.whatsapp);

      // Leva o foco ao primeiro campo com problema
      var first = Object.keys(errors)[0];
      if (first) fields[first].focus();
      return !first;
    }

    // O erro some assim que a pessoa começa a corrigir
    ['nome', 'whatsapp'].forEach(function (name) {
      fields[name].addEventListener('input', function () {
        if (fields[name].getAttribute('aria-invalid') === 'true') setError(name, '');
      });
    });

    /* --- Envio ----------------------------------------------------------- */

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!validate()) return;

      var tipo = fields.tipo.options[fields.tipo.selectedIndex].text;
      var conta = fields.conta.value.trim() || 'não informado';

      var message =
        'Olá! Meu nome é ' + fields.nome.value.trim() + '. ' +
        'Tenho interesse em energia solar (' + tipo + '). ' +
        'Conta de luz média: ' + conta + '. ' +
        'Meu WhatsApp: ' + fields.whatsapp.value.trim() + '.';

      var url = 'https://wa.me/' + CONFIG.whatsapp + '?text=' + encodeURIComponent(message);
      var opened = window.open(url, '_blank');

      // Se o navegador bloquear a nova aba, abre na própria página
      if (!opened) {
        window.location.href = url;
        return;
      }
      opened.opener = null;

      // Confirmação com link de reserva
      var anchor = document.createElement('a');
      anchor.href = url;
      anchor.target = '_blank';
      anchor.rel = 'noopener';
      anchor.textContent = 'toque aqui para continuar';

      success.textContent = 'Pronto! Abrimos o WhatsApp em outra aba. Se não abriu, ';
      success.appendChild(anchor);
      success.appendChild(document.createTextNode('.'));
      success.hidden = false;
    });
  }


  initHeroVideo();
  initSunPath();
  initTabs();
  initSimulator();
  initReels();
  initContactForm();
})();
