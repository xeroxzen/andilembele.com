import { EARTH_RADIUS, GEO, LEO, buildMission, speed } from '../src/client/kepler.js';

// The only source for footer markup and social links. Builds render it into every page.
export const socialLinks = [
  {label: 'X', url: 'https://x.com/andilejaden', icon: 'x'},
  {label: 'Instagram', url: 'https://www.instagram.com/andilejaden/', icon: 'instagram'},
  {label: 'GitHub', url: 'https://github.com/xeroxzen', icon: 'github'},
  {label: 'LinkedIn', url: 'https://linkedin.com/in/andile-jaden-mbele/', icon: 'linkedin'},
  {label: 'Medium', url: 'https://medium.com/@andilembele', icon: 'medium'},
];
// A public Spotify playlist. Without JavaScript it is a plain link; /playlist.js swaps in the
// player only when clicked, so Spotify loads nothing for visitors who never press play.
export const playlist = {name: 'Let’s Build', id: '6ATKI9IMHGSWtNwGFufjaE'};
const PLAYLIST_ID = /^[A-Za-z0-9]{22}$/;

function renderPlaylist() {
  if (!PLAYLIST_ID.test(playlist.id)) throw Error('footer: playlist.id must be a 22-character Spotify playlist ID');
  return `<div class="playlist" data-playlist-id="${playlist.id}"><a class="playlist-link" href="https://open.spotify.com/playlist/${playlist.id}"><span class="playlist-play" aria-hidden="true"></span><span>Listen to <strong>${playlist.name}</strong>, the playlist I code to</span></a></div>`;
}

// The mission display. Without JavaScript the readout holds the flight plan; /site.js animates it.
function renderMission() {
  const {transfer, budget} = buildMission();
  const km = (value) => Math.round(value).toLocaleString('en-US');
  const hours = (transfer.time / 3600).toFixed(2);
  const row = (key, label, value) => `<div><dt>${label}</dt><dd data-t="${key}">${value}</dd></div>`;
  const readout = row('phase', 'Phase', 'Parking orbit') + row('time', 'Mission clock', 'T+ 00:00:00') + row('alt', 'Altitude', `${km(LEO - EARTH_RADIUS)} km`)
    + row('vel', 'Velocity', `${speed(LEO, LEO).toFixed(2)} km/s`) + row('dv', 'Δv spent', `0.00 of ${budget.toFixed(2)} km/s`) + row('warp', 'Time warp', '1×');
  const plan = `<ol class="flight-plan"><li><span>Burn 1</span> ${transfer.dv1.toFixed(2)} km/s prograde at ${km(LEO - EARTH_RADIUS)} km</li><li><span>Coast</span> ${hours} hours to apogee</li><li><span>Burn 2</span> ${transfer.dv2.toFixed(2)} km/s to circularise at ${km(GEO - EARTH_RADIUS)} km</li></ol>`;
  const canvas = '<canvas class="orbit-canvas" data-orbit role="img" aria-label="A craft climbing from low Earth orbit to geostationary orbit and back on Hohmann transfers, drawn to scale around a rotating Earth."></canvas>';
  return `<section class="mission" aria-labelledby="mission-title"><div class="mission-inner"><div class="mission-copy"><p class="mission-eyebrow">Two-body problem, solved live</p><h2 class="mission-title" id="mission-title">Parking orbit to geostationary in two burns.</h2><p class="mission-lead">A Hohmann transfer is the cheapest way between two circular orbits. Every position here comes from Kepler’s equation, solved in your browser each frame.</p>${plan}</div><div class="mission-stage js-only">${canvas}</div><dl class="telemetry" aria-label="Telemetry">${readout}</dl></div></section>`;
}

export function renderFooter() {
  const social = socialLinks.map(({label,url,icon}) => `<a href="${url}" target="_blank" rel="noopener"><img src="/assets/icons/${icon}.svg" alt="" width="16" height="16">${label} <span aria-hidden="true">↗</span></a>`).join('');
  const fine = '<p class="footer-fine">Drawn to scale: Earth radius 6,378 km, μ 398,600 km³/s², orbits inclined 28.5°, the latitude of Cape Canaveral. Time is compressed; the clock is not.</p>';
  return `<footer>${renderMission()}<div class="footer-inner"><div class="footer-start"><span>Andile Jaden Mbele</span>${renderPlaylist()}</div><nav class="social-links" aria-label="Social links">${social}</nav></div>${fine}</footer>`;
}
