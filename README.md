# Bücherregal
Handy-App (PWA) für die eigenen Bücher und Mangas: Strichcode scannen, Lücken in Reihen sehen, nichts doppelt kaufen.

- Die Sammlung liegt nur im Browser des Geräts (IndexedDB), nicht in diesem Repository.
- Echte Buchrücken: Regal fotografieren, die App schneidet die Rücken aus. Fotos bleiben auf dem Gerät.
- Regalfoto lesen: Google Gemini mit eigenem Schlüssel, der nur auf dem Gerät liegt. Dabei geht das Foto an Google.
- Buchdaten: Deutsche Nationalbibliothek (SRU), ersatzweise Open Library. Cover: Open Library.
- Schriften: Outfit und Archivo (OFL). Strichcode-Ersatz für Browser ohne BarcodeDetector: ZXing (Apache 2.0).
