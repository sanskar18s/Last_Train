# The Last Track • Crossfire V7

Open dist/index.html in a WebGL 2 browser to play. For development use Node 20+ and run `npm ci`, then `npm start`. Visit http://127.0.0.1:8080. Restart after changes. The root index.html is a build template.

## Play

Basic training offers six guided drills with no incoming damage or campaign save writes. Story campaign follows the turbine rescue across five sectors of seven waves. Endless cycles the route with increasing threats. Starting a new run replaces the single local save after confirmation. Continue works on the same browser and origin.

Aim with the mouse and hold left click to shoot. F switches weapons, R or right click reloads, Q activates Fury and P or Escape pauses. On touch, tap a target or drag to move the sight. Toggle auto fire from Pause and use the separate Fire button for manual shots. Shoot red rings first.

## Route and combat

The first six waves include a tree ambush on wave 2, a shooter behind moving shutters on wave 3, a cable descent on wave 4, a convoy on wave 5 and a burning wreck on wave 6. Shoot the gold diamond at the cable anchor or fuel tank for an extra 250 points. The tank explosion also delays visible attackers by two seconds. Cover models and timelines live in ambush.js.

The rails and highways share a moving curve. The locomotive and carriages follow their own tangents. Districts change between waves, with pines, truss bridges, high streets, sandstone cliffs and icy passes. During rooftop attacks the train slows to keep snipers in view. Shoot while they are above cover. Aim at exposed vehicle gunners when they rise from their hatches. Some waves have a second attack from another direction. Detonate a bomb near active enemies to delay their shots by two seconds.

Run npm test for the three campaign simulations, tyre contact, cover, portrait visibility and training tests. Route geometry lives in route.js and world.js. Edit formations and enemy behaviour in director.js.

## Audio

Use Test sound in the main menu or Pause for a three-note chime and a sample from the game. The slider changes the master level. Test sound restores an audible setting if previously muted. The output indicator measures the browser mix before system volume and speaker routing. If it shows activity and you hear nothing, check the tab, browser permission, OS mixer and output device. Open the downloaded file in a WebGL 2 browser rather than a file preview.

43 supplied cues are integrated. The 36 short effects are WAV. Seven long loops have 112 kbps MP3 copies for the browser. Original loop WAV files are in audio/originals. The build reads only direct audio/ files. Crossfire-V5-Sound-Checklist.csv contains the original naming reference. The six optional voice lines remain text only. Add voice_01.wav through voice_06.wav directly to audio/ and run npm run build to include recordings.

## Hosting

Run npm run build and upload the contents of dist with index.html and favicon.ico at the site root. An embedded icon also works offline. On hosts requiring authentication, allow public reads to the game and favicon. The game requests the CrazyGames SDK only on detected platform domains, CrazyGames embeds or explicit ?sdk=1. Check in the platform preview before release. No ads are included. Font and library notices are embedded and included in licenses/.
