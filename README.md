# 360° Photo Papercraft Panorigami

I made this so that 360° photos can be displayed at home. You choose a photo, print the template, cut it out and fold it into a solid.

**https://hooked-on-mas.github.io/panorigami/**

360°写真を部屋に飾れるように、ペーパークラフトの型紙にするページを作りました。日本語で使えます。

![The A4 template for the 26-face shape and a drawing of the folded model](og.jpg)

The picture is drawn by the page from its own sample. It is not a photo of a real model.

The sample is a drawing too, in the style of cut paper, and shows a real place: Arakurayama Sengen Park in Fujiyoshida, Japan, with the shrine Arakura Fuji Sengen below it, in April. It is seen from a point in the air above the long stairs. Mount Fuji and the gate are in front, the five-storied pagoda is behind. The outline of Mount Fuji and the course of the stairs follow the map. The slopes, the trees and the houses are drawn freely, and the big cherry tree in front is an addition. Mount Fuji is drawn 2.2 times as high as it looks from there, and pagoda, gate and shrine are larger than in reality too. A program drew all of it, sheet by sheet, without any photo.

There are solids with 6, 12, 20, 26, 32 and 80 faces, and strips to glue onto a ball of 4 to 10 cm. On one sheet of A4 the solids come out 5 to 7 cm tall. The 12-face shape on six sheets is 19 cm.

If a cut would go through somebody's face, draw a box around it and the page turns the photo to move the cuts away. That does not always work out, so it tells you how many are left. You can also change the colors, print six versions on one sheet to compare them, and blur or cover parts of the photo.

## What you need

- A 360° photo as JPEG, PNG or WebP, twice as wide as it is tall. Ordinary photos do not work.
- A printer set to 100% (actual size). Each sheet has a line of 50 mm, or 2 inches, to check with a ruler.
- Scissors, and a toothpick for the last edge. Only the ball needs glue.

## Not tested yet

- The solids are held by tabs that hook into each other. How long each tab has to be is calculated, and no model has been built from paper with them so far. If they slip, please open an issue with the shape and the paper size.
- Safari, Firefox and real phones. So far it has only run in Chrome on a computer.
- The wording in the 14 languages besides Japanese and English. No native speaker has read it.

## Privacy

Your photo is processed in your browser and is not uploaded.

The published page counts visits with Google Analytics. It sets cookies and sends Google the page, the site you came from, your device, browser, screen size and language, and the time spent. Google works out a rough location from the IP address. "See what was sent" in the first step shows it. If your time zone is in Europe or a French territory, or is hidden, nothing is loaded from Google. A copy you run yourself counts nothing.

Your language, unit and a paper size from the longer list are remembered in your browser. The site is on GitHub Pages, and GitHub may log IP addresses.

## Run it yourself

There is nothing to build. Start a web server in the folder, for example `python -m http.server 8000`, and open http://localhost:8000/.

The map in the language menu is made with [Natural Earth](https://www.naturalearthdata.com/), which is in the public domain. The positions in the sample come from [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, ODbL) and the heights of the mountains from NASA's SRTM. The code is under the [MIT license](LICENSE).
