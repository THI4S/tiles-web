/* Tiles Web: browser-native device edition. App data stays in this browser. */
(() => {
  Object.assign(APPS, {
    news: {name:'RSS', ic:'messages'},
    smsserver: {name:'Serwer SMS', ic:'messages'},
  });
  const WEB_APPS = ['news','smsserver'];
  S.layout = Array.isArray(S.layout) ? S.layout : JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
  for (const id of WEB_APPS) if (!S.layout.some(tile => tile[0] === id)) S.layout.push([id,'m']);
  store.set('layout', S.layout);

  const esc = escapeHTML;
  let weatherData = null, weatherError = '', weatherBusy = false;
  let newsItems = [], newsError = '', newsBusy = false;
  let galleryFiles = [], localFiles = [], musicFiles = [], cameraStream = null;
  let storeItems = [], storeError = '', storeBusy = false;
  let browserUrl = store.get('web.browserUrl','https://www.wikipedia.org/');
  let browserFrame = false;
  const objectUrls = new WeakMap();
  const objectUrl = file => { if (!objectUrls.has(file)) objectUrls.set(file, URL.createObjectURL(file)); return objectUrls.get(file); };
  const appRow = (name, detail='') => `<div class="row">${esc(name)}${detail?`<small>${esc(detail)}</small>`:''}</div>`;
  const external = (url,label) => `<a class="demo-action" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  const picker = (accept,multiple=false,kind='files') => `<label class="demo-action file-pick">Wybierz ${kind==='gallery'?'zdjęcia':kind==='music'?'utwory':'pliki'}<input type="file" data-file-kind="${kind}" accept="${accept}" ${multiple?'multiple':''} hidden></label>`;

  appPages.settings = () => {
    const base = appPages.__nativeSettings ? appPages.__nativeSettings() : null;
    return [
      ['personalizacja', () => `<div class="row">Kolor akcentu</div><div class="swatches">${ACCENTS.map(c=>`<button class="sw ${c===S.accent?'on':''}" data-accent="${c}" data-focusable style="background:${c}" aria-label="${c}"></button>`).join('')}</div><button class="toggle ${S.theme==='light'?'on':''}" data-act="theme" data-focusable><span class="sw2"></span>Jasny motyw</button><div class="row click" data-act="reset" data-focusable>Przywróć domyślny Start</div>`],
      ['urządzenie', () => `<div class="huge">Tiles 11</div>${appRow('Tiles Web','Urządzeniem jest ta karta przeglądarki.')}${appRow('Dane','Ustawienia, notatki i wiadomości demonstracyjne są zapisane lokalnie.')}${appRow('Uprawnienia','Aparat i pliki proszą o zgodę przeglądarki przy pierwszym użyciu.')}${appRow('Sieć',navigator.onLine?'Połączenie dostępne':'Tryb offline')}`],
      ...(base || [['system',()=>appRow('System','Wersja przeglądarkowa')]])
    ];
  };
  appPages.browser = () => [['przeglądaj', () => `<form class="demo-form" data-web-form="browser"><label>Adres internetowy<input name="url" type="url" value="${esc(browserUrl)}" placeholder="https://example.org" data-focusable required></label><button type="submit" data-focusable>Otwórz stronę</button></form><div class="web-note">Część witryn blokuje wyświetlanie wewnątrz innej strony. Użyj przycisku, aby otworzyć ją w nowej karcie.</div><div class="web-browser">${browserFrame?`<iframe title="Strona internetowa" src="${esc(browserUrl)}" sandbox="allow-forms allow-scripts allow-popups" referrerpolicy="no-referrer"></iframe>`:`<div class="web-empty"><div class="huge">${icon('browser')}</div><p>Przeglądarka Tiles</p><p>Wpisz adres powyżej lub otwórz stronę w nowej karcie.</p>${external(browserUrl,'Otwórz w nowej karcie')}</div>`}</div>`]];
  appPages.weather = () => [['teraz', () => `<form class="demo-form" data-web-form="weather"><label>Miasto<input name="city" value="${esc(S.weatherCity)}" autocomplete="off" data-focusable required></label><button type="submit" data-focusable>${weatherBusy?'Pobieranie…':'Pobierz pogodę'}</button></form>${weatherError?`<div class="row">${esc(weatherError)}</div>`:''}${weatherData?`<div class="huge">${Math.round(weatherData.current.temperature_2m)}°</div>${appRow(S.weatherCity,`Odczuwalna ${Math.round(weatherData.current.apparent_temperature)}° · wiatr ${Math.round(weatherData.current.wind_speed_10m)} km/h`)}<div class="web-forecast">${weatherData.daily.time.map((day,i)=>`<div class="row">${esc(new Date(day+'T12:00:00').toLocaleDateString('pl-PL',{weekday:'long'}))}<small>${Math.round(weatherData.daily.temperature_2m_max[i])}° / ${Math.round(weatherData.daily.temperature_2m_min[i])}°</small></div>`).join('')}</div><small>Źródło: Open-Meteo · pobrano na żądanie</small>`:appRow('Prognoza Open-Meteo','Wpisz miejscowość i wybierz „Pobierz pogodę”.')}</div>`]];
  appPages.photos = () => [['biblioteka', () => `${picker('image/*',true,'gallery')}<div class="web-note">Wybierz zdjęcia z urządzenia. Przeglądarka nie wysyła ich na serwer.</div><div class="web-gallery">${galleryFiles.map((f,i)=>`<figure><img src="${objectUrl(f)}" alt="${esc(f.name)}"><figcaption>${esc(f.name)}</figcaption><button class="demo-action" data-gallery-remove="${i}">Usuń z widoku</button></figure>`).join('')||appRow('Brak zdjęć','Dodaj obrazy, aby zobaczyć je w galerii.')}</div>`]];
  appPages.files = () => [['pliki', () => `${picker('*/*',true,'files')}<div class="web-note">Dostęp jest ograniczony do plików wskazanych przez Ciebie. Pobranie tworzy kopię przez przeglądarkę.</div>${localFiles.map((f,i)=>`<div class="row">${esc(f.name)}<small>${(f.size/1024).toFixed(1)} KB · ${esc(f.type||'plik')}</small><button class="demo-action" data-file-download="${i}">Pobierz kopię</button></div>`).join('')||appRow('Ten folder jest pusty','Wybierz pliki z urządzenia, aby je wyświetlić.')}`], ['informacje', () => `${appRow('Prywatność','Pliki pozostają na Twoim urządzeniu. Tiles Web nie ma dostępu do całego dysku.')}${appRow('Kosz i archiwa','Operacje systemu plików są dostępne w natywnej wersji Tiles.')}`]];
  appPages.camera = () => [['aparat', () => `<div class="web-camera"><video id="webCameraVideo" autoplay playsinline muted></video><div id="cameraPlaceholder">Aparat wymaga zgody i połączenia HTTPS.</div></div><div class="web-actions"><button class="demo-action" data-camera="start">Włącz aparat</button><button class="demo-action" data-camera="capture">Zrób zdjęcie</button><button class="demo-action" data-camera="stop">Wyłącz</button></div><div class="web-note">Zdjęcie zostanie zapisane w galerii tej karty przeglądarki.</div>`]];
  appPages.music = () => [['biblioteka', () => `${picker('audio/*',true,'music')}<div class="web-note">Odtwarzanie odbywa się lokalnie w przeglądarce. Pliki nie są przesyłane.</div><div class="web-music">${musicFiles.map((f,i)=>`<div class="row">${esc(f.name)}<audio controls preload="none" src="${objectUrl(f)}"></audio></div>`).join('')||appRow('Brak utworów','Wybierz pliki audio z urządzenia.')}</div>`]];
  appPages.news = () => [['czytnik', () => `<form class="demo-form" data-web-form="news"><label>Źródło RSS<input name="feed" type="url" value="${esc(store.get('web.feed','https://feeds.bbci.co.uk/news/world/rss.xml'))}" data-focusable required></label><button type="submit" data-focusable>${newsBusy?'Odświeżanie…':'Odśwież wiadomości'}</button></form>${newsError?appRow('Nie udało się odświeżyć',newsError):''}${newsItems.map(n=>`<div class="row">${external(n.link,n.title)}<small>${esc(n.date||'')}</small><small>${esc(n.description||'')}</small></div>`).join('')||appRow('Czytnik RSS','Podaj kanał RSS. Pobieranie przez publiczną usługę konwersji RSS.')}`]];
  appPages.smsserver = () => [['status', () => `<div class="huge">SMS</div>${appRow('Serwer natywny','tiles-sms-server jest częścią systemu Tiles.')}${appRow('Tiles Web','Tryb podglądu: serwer SMS i modem nie są podłączone do tej strony.')}${appRow('Wiadomości lokalne',`${S.demo.sms.length} zapisanych w tej przeglądarce`)}${appRow('Prywatność','Formularz wiadomości przechowuje demonstracyjne wpisy wyłącznie w pamięci tej przeglądarki.')}`], ['konfiguracja', () => `<form class="demo-form" data-web-form="sms-config"><label>Adres serwera<input name="endpoint" type="url" value="${esc(store.get('web.smsEndpoint','http://127.0.0.1:8787'))}" data-focusable></label><button type="submit" data-focusable>Zapisz adres</button></form>${appRow('Podłączenie','Strona GitHub Pages nie uruchamia backendu ani nie uzyskuje dostępu do modemu.')}`]];
  appPages.messages = () => [
    ['wątki',()=>S.demo.sms.slice().reverse().map(m=>`<div class="row">${esc(m.recipient)}<small>${esc(m.body)} · ${esc(m.when)}</small></div>`).join('')||appRow('Brak wiadomości')],
    ['nowa',()=>`<form class="demo-form" data-demo-form="sms"><label>Odbiorca<input name="recipient" required placeholder="Kontakt lub numer telefonu" data-focusable></label><label>Wiadomość<textarea name="body" required maxlength="500" data-focusable></textarea></label><button type="submit" data-focusable>Zapisz lokalnie</button><small>Podgląd w przeglądarce nie wysyła SMS-ów. Do wysłania potrzebny jest natywny serwer i modem.</small></form>`]
  ];
  appPages.store = () => [['katalog F-Droid', () => `<form class="demo-form" data-web-form="store"><label>Szukaj aplikacji<input name="query" value="${esc(store.get('web.storeQuery',''))}" placeholder="np. VLC" data-focusable></label><button type="submit" data-focusable>${storeBusy?'Szukam…':'Szukaj'}</button></form>${storeError?appRow('Wyszukiwanie niedostępne',storeError):''}${storeItems.map(a=>`<div class="row">${esc(a.name)}<small>${esc(a.summary||a.id)}</small>${external(a.url,'Szczegóły w F-Droid')}</div>`).join('')||appRow('Katalog F-Droid','Wyszukaj w publicznym katalogu. Instalacja APK wymaga Androida, którego przeglądarka nie udostępnia.')}${appRow('Aurora Store','Aplikację APK można pobrać i zainstalować w natywnym Tiles.')}`]];

  function renderCurrent(){ if(S.app) { renderApp(); focusFirst(); } }
  async function fetchWeather(city){
    weatherBusy=true;weatherError='';weatherData=null;renderCurrent();
    try{
      const g=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=pl&format=json`);
      if(!g.ok) throw new Error('usługa geokodowania zwróciła błąd');
      const place=(await g.json()).results?.[0]; if(!place) throw new Error('nie znaleziono miejscowości');
      const u=new URL('https://api.open-meteo.com/v1/forecast');
      u.search=new URLSearchParams({latitude:place.latitude,longitude:place.longitude,current:'temperature_2m,apparent_temperature,wind_speed_10m',daily:'temperature_2m_max,temperature_2m_min',timezone:'auto',forecast_days:'5'});
      const r=await fetch(u);if(!r.ok)throw new Error('usługa prognozy zwróciła błąd');weatherData=await r.json();
      S.weatherCity=`${place.name}${place.country?`, ${place.country}`:''}`;store.set('weatherCity',S.weatherCity);
      const current=weatherData.current, high=weatherData.daily.temperature_2m_max[0], low=weatherData.daily.temperature_2m_min[0];
      APPS.weather.faces=[()=>`<div class="f-row"><span class="f-big">${Math.round(current.temperature_2m)}°</span><span class="f-txt">${esc(S.weatherCity)}<br>Open-Meteo</span></div>`,()=>`<div class="f-txt"><b>Dziś</b> ${Math.round(high)}° / ${Math.round(low)}°<br>wiatr ${Math.round(current.wind_speed_10m)} km/h</div>`];
      if(!S.app)renderStart();
    }catch(e){weatherError=`Brak danych online: ${e.message}. Sprawdź połączenie.`;}finally{weatherBusy=false;renderCurrent();}
  }
  async function fetchNews(feed){
    newsBusy=true;newsError='';newsItems=[];store.set('web.feed',feed);renderCurrent();
    try{
      const u=`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed)}`;
      const r=await fetch(u);if(!r.ok)throw new Error('brak odpowiedzi usługi RSS');const data=await r.json();
      if(data.status!=='ok')throw new Error(data.message||'niepoprawny kanał RSS');
      newsItems=(data.items||[]).slice(0,20).map(x=>({title:x.title||'Bez tytułu',link:x.link||feed,date:x.pubDate||'',description:(x.description||'').replace(/<[^>]*>/g,' ').slice(0,280)}));
    }catch(e){newsError=`${e.message}. Możesz otworzyć kanał w Przeglądarce.`;}finally{newsBusy=false;renderCurrent();}
  }
  async function fetchStore(query){
    storeBusy=true;storeError='';storeItems=[];store.set('web.storeQuery',query);renderCurrent();
    try{
      const r=await fetch(`https://search.f-droid.org/api/search_apps?q=${encodeURIComponent(query)}`);if(!r.ok)throw new Error('wyszukiwarka F-Droid jest niedostępna');
      const data=await r.json();storeItems=(data.apps||[]).slice(0,20).map(a=>({name:a.name||'Aplikacja',summary:a.summary||'',url:a.url||'https://f-droid.org',id:(a.url||'').split('/').filter(Boolean).pop()}));
      if(!storeItems.length)storeError='Brak wyników.';
    }catch(e){storeError=`${e.message}. Instalacja wymaga natywnej aplikacji Tiles Store.`;}finally{storeBusy=false;renderCurrent();}
  }
  function addFiles(input,kind){
    const files=[...input.files||[]];
    if(kind==='gallery')galleryFiles.push(...files);
    else if(kind==='music')musicFiles.push(...files);
    else localFiles.push(...files);
    renderCurrent();
  }
  function stopCamera(){ if(cameraStream){cameraStream.getTracks().forEach(t=>t.stop());cameraStream=null;} }

  screen.addEventListener('submit', e => {
    const form=e.target.closest('[data-web-form]'); if(!form)return;
    e.preventDefault();const data=new FormData(form),kind=form.dataset.webForm;
    if(kind==='weather'){const city=String(data.get('city')||'').trim();if(city)fetchWeather(city);}
    if(kind==='news'){const feed=String(data.get('feed')||'').trim();if(feed)fetchNews(feed);}
    if(kind==='store'){const query=String(data.get('query')||'').trim();if(query)fetchStore(query);}
    if(kind==='browser'){
      let url=String(data.get('url')||'').trim();if(!/^https?:\/\//i.test(url))url='https://'+url;
      try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol))throw new Error('');browserUrl=u.href;store.set('web.browserUrl',browserUrl);browserFrame=true;renderCurrent();}
      catch{toast('Wpisz poprawny adres HTTP lub HTTPS');}
    }
    if(kind==='sms-config'){store.set('web.smsEndpoint',String(data.get('endpoint')||''));toast('Adres zapisany lokalnie');}
  });
  screen.addEventListener('change', e => {
    if(e.target.matches('[data-file-kind]'))addFiles(e.target,e.target.dataset.fileKind);
  });
  screen.addEventListener('click', async e => {
    const cam=e.target.closest('[data-camera]');if(cam){
      const action=cam.dataset.camera;
      if(action==='start'){
        try{cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});const video=$('#webCameraVideo');if(video){video.srcObject=cameraStream;$('#cameraPlaceholder').hidden=true;}}
        catch(err){toast(`Aparat niedostępny: ${err.name==='NotAllowedError'?'brak zgody':err.message}`);}
      }
      if(action==='capture'){
        const video=$('#webCameraVideo');if(!video?.videoWidth){toast('Najpierw włącz aparat');return;}
        const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;canvas.getContext('2d').drawImage(video,0,0);
        canvas.toBlob(blob=>{if(blob){galleryFiles.unshift(new File([blob],`Tiles-${new Date().toISOString().replace(/[:.]/g,'-')}.jpg`,{type:'image/jpeg'}));toast('Zdjęcie dodano do Galerii');}},'image/jpeg',.92);
      }
      if(action==='stop'){stopCamera();const video=$('#webCameraVideo');if(video)video.srcObject=null;const placeholder=$('#cameraPlaceholder');if(placeholder)placeholder.hidden=false;}
    }
    const rem=e.target.closest('[data-gallery-remove]');if(rem){const [removed]=galleryFiles.splice(Number(rem.dataset.galleryRemove),1);if(removed&&objectUrls.has(removed)){URL.revokeObjectURL(objectUrls.get(removed));objectUrls.delete(removed);}renderCurrent();}
    const dl=e.target.closest('[data-file-download]');if(dl){const f=localFiles[Number(dl.dataset.fileDownload)];if(f){const a=document.createElement('a');a.href=objectUrl(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}}
    const link=e.target.closest('a[target="_blank"]');if(link&&S.app==='browser')browserFrame=false;
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCamera();});
  const oldClose = closeApp;
  closeApp = function(){ if(S.app==='camera')stopCamera();browserFrame=false;oldClose(); };
  renderStart();renderList();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => {});
})();
