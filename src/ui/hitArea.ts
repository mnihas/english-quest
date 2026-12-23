import Phaser from 'phaser';

/**
 * Obszar dotyku kontenera, którego pozycja to lewy górny róg.
 *
 * Phaser dodaje do punktu dotknięcia pół rozmiaru kontenera, więc prostokąt
 * musi zaczynać się w (szerokość / 2, wysokość / 2). Bez tego pole dotyku jest
 * przesunięte w lewo i do góry, a dotknięcie brzegu skały wybiera sąsiednią.
 */
export function placeTopLeftHitArea(
  root: Phaser.GameObjects.Container,
  width: number,
  height: number,
): void {
  root.setSize(width, height);
  if (root.input === null) {
    root.setInteractive(
      new Phaser.Geom.Rectangle(width / 2, height / 2, width, height),
      Phaser.Geom.Rectangle.Contains,
    );
    return;
  }
  (root.input.hitArea as Phaser.Geom.Rectangle).setTo(width / 2, height / 2, width, height);
}
