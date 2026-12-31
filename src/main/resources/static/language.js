// Capture only the initial interface. Dynamic views translate their own labels,
// keeping visitor input, URLs and saved data out of the dictionary.
(() => {
  const translations = {
    "Portfolio": "Portafolio",
    "Create and download local PDF expense reports with a visible processing queue.": "Crea y descarga informes de gastos en PDF y sigue su progreso en la cola.",
    "Report Studio · Local PDF workspace": "Report Studio · Informes PDF locales",
    "Report Studio home": "Inicio de Report Studio",
    "Local workspace": "Espacio local",
    "FROM ROWS TO A READY-TO-SHARE PDF": "DE TUS GASTOS A UN PDF LISTO PARA COMPARTIR",
    "Your reports.": "Tus informes.",
    "Without the busywork.": "Sin tareas repetitivas.",
    "Add your expense rows, send them to the queue, and download a clear PDF when it is ready.": "Agrega tus gastos, envíalos a la cola y descarga el PDF cuando esté listo.",
    "01 · COMPOSE": "01 · PREPARAR",
    "Create a report": "Crear informe",
    "Use sample data": "Usar datos de ejemplo",
    "Report title": "Título del informe",
    "December expense report": "Gastos de diciembre",
    "Expense rows": "Gastos",
    "0 of 500": "0 de 500",
    "USD amounts. Printable Latin characters, including Spanish accents.": "Importes en USD. Se admiten caracteres latinos imprimibles, incluidos los acentos.",
    "＋ Add another row": "＋ Agregar otra fila",
    "PDF · A4 · Up to 500 rows": "PDF · A4 · Hasta 500 filas",
    "Generate PDF": "Generar PDF",
    "Keep moving.": "Sigue trabajando.",
    "We will handle the PDF.": "Nos encargamos del PDF.",
    "Generation runs in the background. Your report moves from queued to running, then becomes available below.": "El informe se genera en segundo plano. Puedes seguir su progreso y descargarlo aquí cuando esté listo.",
    "Queued": "En cola",
    "Running": "En proceso",
    "Ready": "Listo",
    "A workspace on your machine": "Espacio local en tu equipo",
    "Report history is stored in H2 and generated PDFs in your local data directory.": "El historial se guarda en H2 y los PDF en tu directorio local de datos.",
    "This portfolio demo uses one shared local workspace. Use synthetic data when demonstrating it.": "Esta demo comparte un espacio local. Usa datos ficticios.",
    "02 · DOWNLOAD": "02 · DESCARGAR",
    "Recent reports": "Informes recientes",
    "Refresh": "Actualizar",
    "The latest 20 reports. Status refreshes automatically.": "Los últimos 20 informes. El estado se actualiza automáticamente.",
    "Loading your workspace…": "Cargando tu espacio…",
    "Create and download sample PDF expense reports with a visible processing queue.": "Crea y descarga informes de ejemplo en PDF y sigue su progreso en la cola.",
    "Report Studio · Demo PDF workspace": "Report Studio · Demo de informes PDF",
    "Demo session ended. Reload the page to start again.": "La sesión terminó. Recarga la página para empezar de nuevo.",
    "Demo limit reached. Wait a minute.": "Alcanzaste el límite de la demo. Espera un minuto.",
    "Demo temporarily unavailable": "La demo no está disponible en este momento.",
    "30-minute demo": "Demo de 30 minutos",
    "Use sample data or add fictional rows, send them to the queue, and download a clear PDF when it is ready.": "Usa datos de ejemplo o agrega gastos ficticios, envíalos a la cola y descarga el PDF cuando esté listo.",
    "Temporary workspace": "Espacio temporal",
    "Your reports are available in this browser session for up to 30 minutes.": "Tus informes estarán disponibles en esta sesión del navegador hasta 30 minutos.",
    "Files are cleared automatically. Use fictional data only.": "Los archivos se eliminan automáticamente. Usa solo datos ficticios.",
    "PDF · A4 · Up to 25 rows": "PDF · A4 · Hasta 25 filas",
    "of": "de",
    "Date": "Fecha",
    "Category": "Categoría",
    "Amount (USD)": "Importe (USD)",
    "Description": "Descripción",
    "Remove expense row": "Quitar gasto",
    "Food": "Comida",
    "Transport": "Transporte",
    "Office": "Oficina",
    "Optional note": "Nota opcional",
    "Sample expense report": "Informe de gastos de ejemplo",
    "Synthetic lunch expense": "Almuerzo de ejemplo",
    "Synthetic bus fare": "Pasaje de autobús de ejemplo",
    "Synthetic stationery": "Papelería de ejemplo",
    "Sample rows loaded. Select Generate PDF to create the report.": "Ejemplos cargados. Selecciona «Generar PDF» para crear el informe.",
    "Add at least one expense row.": "Agrega al menos un gasto.",
    "Sending your report to the queue…": "Enviando el informe a la cola…",
    "Report accepted:": "Informe recibido:",
    "Its status will appear below.": "Verás su estado más abajo.",
    "Unable to submit the report.": "No se pudo enviar el informe.",
    "Your first report starts here. Add rows above or try the sample data.": "Crea tu primer informe. Agrega gastos o prueba los datos de ejemplo.",
    "row": "fila",
    "rows": "filas",
    "QUEUED": "EN COLA",
    "RUNNING": "EN PROCESO",
    "COMPLETED": "LISTO",
    "FAILED": "ERROR",
    "Download PDF ↓": "Descargar PDF ↓",
    "Submit again above": "Vuelve a enviarlo",
    "Processing…": "Procesando…",
    "Cannot refresh report history. Check that the local server is running.": "No se pudo actualizar el historial. Comprueba que el servidor local esté activo.",
    "Cannot refresh report history. Reload the demo and try again.": "No se pudo actualizar el historial. Recarga la demo e inténtalo de nuevo.",
    "PDF generation failed. Submit the report again.": "No se pudo generar el PDF. Envía el informe de nuevo.",
    "Processing queue is full. Submit the report again later.": "La cola está llena. Envía el informe más tarde.",
    "Processing queue is full. Try again later.": "La cola está llena. Inténtalo más tarde.",
    "Check the report fields and try again.": "Revisa los campos del informe y vuelve a intentarlo.",
    "Too many requests. Try again later.": "Demasiadas solicitudes. Inténtalo más tarde."
  };
  const hosted = /(^|\.)carlosrcardoza\.uk$/.test(location.hostname);

  function preference() {
    try {
      const value = hosted ? document.cookie.match(/(?:^|; *)cc_lang=(en|es)(?:;|$)/)?.[1]
        : localStorage.getItem('cc_lang');
      return value === 'es' ? 'es' : 'en';
    } catch { return 'en'; }
  }

  function remember(language) {
    try {
      if (hosted) document.cookie = 'cc_lang=' + language + '; Domain=carlosrcardoza.uk; Path=/; Max-Age=31536000; Secure; SameSite=Lax';
      else localStorage.setItem('cc_lang', language);
    } catch { /* Still switch the current page when storage is blocked. */ }
  }

  let language = preference();
  const bindings = [];
  const t = key => language === 'es' && Object.hasOwn(translations, key) ? translations[key] : key;
  function bind(root) {
    const tree = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = tree.nextNode(); node; node = tree.nextNode()) {
      const original = node.data;
      const key = original.trim();
      if (!Object.hasOwn(translations, key)) continue;
      const target = node;
      bindings.push(() => { target.data = original.replace(key, () => t(key)); });
    }
    for (const el of root.querySelectorAll('[aria-label], [placeholder], [title], meta[name=description]')) {
      for (const attr of ['aria-label', 'placeholder', 'title', 'content']) {
        const key = el.getAttribute(attr);
        if (key && Object.hasOwn(translations, key)) bindings.push(() => el.setAttribute(attr, t(key)));
      }
    }
  }

  const switches = document.querySelectorAll('.lang-toggle');
  function render() {
    document.documentElement.lang = language;
    bindings.forEach(update => update());
    switches.forEach(button => {
      button.lang = language === 'es' ? 'en' : 'es';
      button.querySelector('span').textContent = language === 'es' ? 'English' : 'Español';
    });
    window.dispatchEvent(new Event('languagechangeapp'));
  }
  bind(document);
  window.i18n = { t, get es() { return language === 'es'; }, get locale() { return language + '-US'; } };
  switches.forEach(button => button.addEventListener('click', () => {
    language = language === 'es' ? 'en' : 'es';
    remember(language);
    render();
  }));
  function sync() {
    const next = preference();
    if (next !== language) { language = next; render(); }
  }
  window.addEventListener('pageshow', sync);
  window.addEventListener('focus', sync);
  render();
})();
