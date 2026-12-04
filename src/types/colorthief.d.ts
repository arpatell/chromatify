declare module 'colorthief' {
  type RGB = [number, number, number];

  export default class ColorThief {
    getColor(image: HTMLImageElement, quality?: number): RGB | null;
    getPalette(image: HTMLImageElement, colorCount?: number, quality?: number): RGB[] | null;
  }
}
