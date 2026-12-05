import { ChangeDetectionStrategy, Component, ElementRef, forwardRef, inject } from '@angular/core';
import { F_BACKGROUND_PATTERN } from '@foblex/flow';
import type { ITransformModel } from '@foblex/2d';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const GRID_CELL_SIZE = 32;

@Component({
  selector: 'app-modeller-background-pattern',
  template: '',
  providers: [{ provide: F_BACKGROUND_PATTERN, useExisting: forwardRef(() => ModellerBackgroundPatternComponent) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModellerBackgroundPatternComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly circlePattern = this.createCirclePattern();
  private readonly circle = this.createCircle();
  private readonly rectPattern = this.createRectPattern();

  get hostElement(): HTMLElement {
    return this.host;
  }

  setTransform(transform: ITransformModel): void {
    const positionX = transform.position.x + transform.scaledPosition.x;
    const positionY = transform.position.y + transform.scaledPosition.y;
    const scaledCellSize = GRID_CELL_SIZE * transform.scale;

    this.rectPattern.setAttribute('x', `${positionX}`);
    this.rectPattern.setAttribute('y', `${positionY}`);
    this.rectPattern.setAttribute('width', `${scaledCellSize}`);
    this.rectPattern.setAttribute('height', `${scaledCellSize}`);
    this.circlePattern.setAttribute('width', `${scaledCellSize}`);
    this.circlePattern.setAttribute('height', `${scaledCellSize}`);
    this.circle.setAttribute('r', `${transform.scale}`);
    this.circle.setAttribute('cx', `${transform.scale / 2}`);
    this.circle.setAttribute('cy', `${transform.scale / 2}`);
  }

  private createCirclePattern(): SVGPatternElement {
    const pattern = document.createElementNS(SVG_NAMESPACE, 'pattern');
    pattern.setAttribute('id', 'circleGrid');
    pattern.setAttribute('patternUnits', 'userSpaceOnUse');
    pattern.setAttribute('width', `${GRID_CELL_SIZE}`);
    pattern.setAttribute('height', `${GRID_CELL_SIZE}`);
    this.host.append(pattern);

    return pattern;
  }

  private createCircle(): SVGCircleElement {
    const circle = document.createElementNS(SVG_NAMESPACE, 'circle');
    circle.setAttribute('fill', 'var(--canvas-grid-color)');
    this.circlePattern.append(circle);

    return circle;
  }

  private createRectPattern(): SVGPatternElement {
    const pattern = document.createElementNS(SVG_NAMESPACE, 'pattern');
    pattern.setAttribute('patternUnits', 'userSpaceOnUse');
    pattern.setAttribute('width', `${GRID_CELL_SIZE}`);
    pattern.setAttribute('height', `${GRID_CELL_SIZE}`);
    this.host.append(pattern);

    const background = document.createElementNS(SVG_NAMESPACE, 'rect');
    background.setAttribute('width', '100%');
    background.setAttribute('height', '100%');
    background.setAttribute('fill', 'url(#circleGrid)');
    pattern.append(background);
    this.appendGridLines(pattern);

    return pattern;
  }

  private appendGridLines(pattern: SVGPatternElement): void {
    const top = document.createElementNS(SVG_NAMESPACE, 'line');
    top.setAttribute('x1', '0');
    top.setAttribute('y1', '0');
    top.setAttribute('x2', '100%');
    top.setAttribute('y2', '0');
    this.styleGridLine(top);

    const left = document.createElementNS(SVG_NAMESPACE, 'line');
    left.setAttribute('x1', '0');
    left.setAttribute('y1', '0');
    left.setAttribute('x2', '0');
    left.setAttribute('y2', '100%');
    this.styleGridLine(left);

    pattern.append(top, left);
  }

  private styleGridLine(line: SVGLineElement): void {
    line.setAttribute('stroke', 'var(--canvas-grid-color)');
    line.setAttribute('stroke-width', '2');
    line.setAttribute('stroke-opacity', '0.55');
  }
}
