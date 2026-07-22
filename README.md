# Switcher3D

Componente UI standalone in HTML, CSS e JavaScript vanilla. Non richiede build,
non effettua richieste di rete e utilizza esclusivamente i parametri ricevuti
dall'applicazione host.

## Utilizzo

```html
<link rel="stylesheet" href="/switcher3d.css">
<script src="/switcher3d.js"></script>
<script>
  FlazioSwitch3D.init({
    holdKey: "Shift",
    tools: toolsFromTheHostApplication,
    onOpen: function (tool) {
      window.location.assign(tool.url);
    }
  });
</script>
```

Ogni elemento di `tools` può contenere:

```js
{
  slug: "tool-id",
  name: "Nome tool",
  tagline: "Categoria",
  description: "Descrizione",
  url: applicationProvidedUrl,
  current: false,
  locked: false,
  svg: "<svg>...</svg>"
}
```

Le proprietà `url`, `svg`, `icon`, `current` e `locked` sono stabilite dal
progetto che integra il componente. In alternativa, `onOpen(tool)` può gestire
la selezione senza utilizzare `tool.url`.

`init()` restituisce `{ open, close, destroy }`.

## Opzioni principali

- `tools`: strumenti da mostrare;
- `holdKey`: tasto che apre il selettore;
- `onOpen(tool)`: callback di selezione;
- `cssUrl`: foglio di stile da caricare automaticamente;
- `icons`: mappa opzionale di icone per slug;
- `accents`: palette opzionale delle card.

## React / Next.js

Il wrapper in `react/Switch3D.jsx` riceve `assetUrl`, `tools`, `holdKey` e
`onOpen` dall'applicazione host.

```jsx
<Switch3D
  assetUrl={publicAssetBase}
  tools={tools}
  holdKey="Shift"
  onOpen={(tool) => navigate(tool.url)}
/>
```

## Demo

`index.html` usa esclusivamente dati fittizi e non naviga verso servizi esterni.
