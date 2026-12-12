# Parked-car comparisons

Each sheet shows the original parked car on the left and the revised car on the right. The airport kerb uses its newly approved default on both sides.

| Camera | Desktop High | Desktop Low | Phone High | Phone Low |
|---|---|---|---|---|
| 05 · Jalan Gambier | [Sheet](desktop-high/05-jalan-gambier.jpg) | [Sheet](desktop-low/05-jalan-gambier.jpg) | [Sheet](phone-high/05-jalan-gambier.jpg) | [Sheet](phone-low/05-jalan-gambier.jpg) |
| 10 · The Spring | [Sheet](desktop-high/10-the-spring.jpg) | [Sheet](desktop-low/10-the-spring.jpg) | [Sheet](phone-high/10-the-spring.jpg) | [Sheet](phone-low/10-the-spring.jpg) |
| 16 · The Spring west | [Sheet](desktop-high/16-the-spring-west.jpg) | [Sheet](desktop-low/16-the-spring-west.jpg) | [Sheet](phone-high/16-the-spring-west.jpg) | [Sheet](phone-low/16-the-spring-west.jpg) |
| 17 · Saradise D1 plaza | [Sheet](desktop-high/17-saradise-d1-plaza.jpg) | [Sheet](desktop-low/17-saradise-d1-plaza.jpg) | [Sheet](phone-high/17-saradise-d1-plaza.jpg) | [Sheet](phone-low/17-saradise-d1-plaza.jpg) |
| 18 · Saradise A2 frontage | [Sheet](desktop-high/18-saradise-a2-front.jpg) | [Sheet](desktop-low/18-saradise-a2-front.jpg) | [Sheet](phone-high/18-saradise-a2-front.jpg) | [Sheet](phone-low/18-saradise-a2-front.jpg) |
| 19 · Airport kerb | [Sheet](desktop-high/19-airport-kerb.jpg) | [Sheet](desktop-low/19-airport-kerb.jpg) | [Sheet](phone-high/19-airport-kerb.jpg) | [Sheet](phone-low/19-airport-kerb.jpg) |
| Jalan Gambier · close row | [Sheet](desktop-high/gambier-close.jpg) | [Sheet](desktop-low/gambier-close.jpg) | [Sheet](phone-high/gambier-close.jpg) | [Sheet](phone-low/gambier-close.jpg) |

## Capture conditions

The production build at `d4e8ffd5` was served by Vite preview. Each flag, quality and display combination started in a fresh Chromium Headless Shell context with a dry morning, `life=0` and `adapt=0`. The capture visited the Waterfront to warm up, then waited for the camera chunk to finish building before each recorded frame. A local Playwright pipe carried Vite preview responses because this session restricts loopback TCP.

Desktop frames are 1024 × 768 pixels. Phone frames are 390 × 844 CSS pixels at 2× device scale, yielding 780 × 1688 images. The close camera stands at world X −133.4 m, Z −211.4 m facing the kerbside row. The [source frames](frames/) retain their original dimensions. The blind set contains all seven camera positions for each display and preset.

View 10 at The Spring produced pixel-identical off/on images on Low for both desktop and phone. The independent captures registered 5,720 additional submitted triangles at that camera on each display, with the same draw count. The original tour camera and both pairs are included.

## Interpretation

The wheel wells use dark faces behind the tyres, the glass reflection comes from a fixed vertex-colour gradient, and the contact patch blends to an estimated asphalt colour. These are visible approximations to assess in the close view and the more distant tour views. The prior airport review also flagged glossy shrubs, clean concrete and glass, and the yellow-green ground. Those observations precede the car comparison.

Give the independent reviewer the [blind rubric and numbered sheets](../blind-3/README.md). Keep the [decoding keys](../keys-3/) separate until the scores and reasons are recorded.
