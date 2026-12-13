// Configuration dynamique : reprend app.json et ajoute le sous-chemin d'hébergement si besoin.
// REMI_BASE_PATH=/REMI pour GitHub Pages (https://<compte>.github.io/REMI/) ; vide pour un domaine dédié.
module.exports = ({ config }) => {
  const base = (process.env.REMI_BASE_PATH || '').replace(/\/+$/, '');
  return base ? { ...config, experiments: { ...config.experiments, baseUrl: base } } : config;
};
