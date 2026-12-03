// Dessine l'icône de l'app (1024×1024) : osascript -l JavaScript icone.js <sortie.png>
ObjC.import('AppKit');

function run(argv) {
  const S = 1024;
  const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
    null, S, S, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0);
  $.NSGraphicsContext.saveGraphicsState;
  $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep));

  const col = (r, g, b, a = 1) => $.NSColor.colorWithSRGBRedGreenBlueAlpha(r / 255, g / 255, b / 255, a);
  const rrect = (x, y, w, h, r) => $.NSBezierPath.bezierPathWithRoundedRectXRadiusYRadius($.NSMakeRect(x, y, w, h), r, r);

  // Fond couleur sable (grille d'icône macOS : 824 px centrés)
  const bg = rrect(100, 100, 824, 824, 185);
  $.NSGradient.alloc.initWithStartingColorEndingColor(col(243, 226, 196), col(212, 178, 128)).drawInBezierPathAngle(bg, -90);

  // Étiquette blanche (format 4:3, comme 40×30 mm) avec ombre douce
  $.NSGraphicsContext.saveGraphicsState;
  const sh = $.NSShadow.alloc.init;
  sh.shadowColor = col(90, 60, 20, 0.35);
  sh.shadowOffset = $.NSMakeSize(0, -14);
  sh.shadowBlurRadius = 30;
  sh.set;
  col(255, 255, 255).setFill;
  rrect(196, 300, 632, 474, 46).fill;
  $.NSGraphicsContext.restoreGraphicsState;

  // Losange de danger (rouge, fond blanc) avec point d'exclamation
  const cx = 378, cy = 537, R = 150;
  const d = $.NSBezierPath.bezierPath;
  d.moveToPoint($.NSMakePoint(cx, cy + R));
  d.lineToPoint($.NSMakePoint(cx + R, cy));
  d.lineToPoint($.NSMakePoint(cx, cy - R));
  d.lineToPoint($.NSMakePoint(cx - R, cy));
  d.closePath;
  d.lineWidth = 26;
  d.lineJoinStyle = $.NSLineJoinStyleRound;
  col(214, 32, 39).setStroke;
  d.stroke;
  col(25, 25, 25).setFill;
  rrect(cx - 15, cy - 22, 30, 108, 15).fill;
  $.NSBezierPath.bezierPathWithOvalInRect($.NSMakeRect(cx - 17, cy - 76, 34, 34)).fill;

  // Lignes de texte
  col(70, 58, 48).setFill;
  rrect(568, 640, 196, 34, 17).fill;
  col(150, 138, 126).setFill;
  [570, 512, 454, 396].forEach((y, i) => rrect(568, y, i === 3 ? 130 : 196, 22, 11).fill);

  $.NSGraphicsContext.restoreGraphicsState;
  const png = rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $({}));
  png.writeToFileAtomically(argv[0], true);
  return 'ok';
}
