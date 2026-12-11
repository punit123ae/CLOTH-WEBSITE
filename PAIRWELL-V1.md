# Pairwell V1 restoration

The section markup, sizing, fonts, colour, card dimensions, eight seasons, default Autumn selection, diagonal card motion and 1050 ms lightning wipe come directly from the original atelier-store V1 source. The storefront ID remains seasonal so the existing navigation continues to work. All photographed products returned by the active store catalogue now appear alongside the eight original editorial choices. The original Add to bag button opens the existing product detail and size selector. Product-specific paired photos or existing stored try-on previews are shown when available; a product without a model photograph is still selectable and shoppable without pretending that the couple is wearing it. Other sections and the admin backend are unchanged.

## Original photo files
The V1 ZIP contained no photo or sprite bytes. Its remote source was media.uidiscovery.com/captures/motion-assets/couple-fashion/; access and reuse rights have not been verified. The existing four bundled editorial photos are retained as a fallback, so the exact original artwork is not yet restored. Evening temporarily uses the winter fallback. No additional remote photo access or paid AI dependency has been introduced.

If you have permission to reuse the original assets, add these files to public/pairwell-v1/: couple-spring.webp, couple-summer.webp, couple-autumn.webp, couple-winter.webp, couple-evening.webp, looks-sprite.webp. Set public/pairwell-v1-assets.json to:

    {"photos":{"spring":"/pairwell-v1/couple-spring.webp","summer":"/pairwell-v1/couple-summer.webp","autumn":"/pairwell-v1/couple-autumn.webp","winter":"/pairwell-v1/couple-winter.webp","evening":"/pairwell-v1/couple-evening.webp"},"sprite":"/pairwell-v1/looks-sprite.webp"}

The original image and sprite slots will then be used, with the existing production files as fallback. If the earlier stored-preview migration is already deployed, it remains supported; no new database migration is required.
