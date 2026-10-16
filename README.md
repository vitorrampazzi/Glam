# Glam

A front-end prototype for discovering beauty professionals and exploring an appointment-booking flow, with services offered at home or at a professional's location.

Developed as an academic project at Colégio Nossa Senhora de Lourdes between August and December 2024.

## Project features

- A directory of hairdressers, barbers, manicurists, and makeup artists.
- Professional cards and portfolio modals populated with demonstration data.
- Sign-up, login, and user-area screens.
- A calendar for selecting dates and a visual booking flow.
- Address lookup by Brazilian postal code through the ViaCEP API.

Sign-up, login, and booking are interface simulations. This repository does not include server-side authentication or a database.

## Technologies

- HTML5 and CSS3
- JavaScript
- Bootstrap 5.3.3 and Bootstrap Icons
- ViaCEP

Bootstrap, icons, and fonts are loaded through CDNs.

## Run locally

```bash
git clone https://github.com/vitorrampazzi/Glam.git
cd Glam
```

Open `index.html` in a browser, or serve the folder with the Live Server extension in VS Code.

There are no dependencies to install and no build step. An internet connection is needed for the CDN assets and postal-code lookup.

**Image assets:** some pages reference images that are not included in this repository, so photos and portfolios may appear incomplete.

## Repository structure

| Path | Purpose |
| --- | --- |
| `index.html` | Home page and professional directory |
| `paginas de profissionais/` | Pages for each professional category |
| `CriarConta.html` and `user.html` | Sign-up and user-area screens |
| `reservar.html` and `concluido.html` | Visual booking flow |
| `js/` | Demonstration data and browser interactions |
| `css/` | Interface styles |

## What I practiced

Building pages with Bootstrap, manipulating the DOM, handling form events, composing modals, and consuming a public API.
