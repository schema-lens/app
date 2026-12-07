import { inject, Injectable, DOCUMENT } from '@angular/core';
import { toCanvas } from 'html-to-image';
import { defer, finalize, from, mergeMap, Observable, of, throwError } from 'rxjs';
import { canvasToBlob } from 'html-to-image/es/util';

export interface DiagramExportOptions {
  format: 'image/png' | 'image/jpeg';
  transparent?: boolean;
  quality?: number;
  additionalClasses: string[];
}

const EXPORT_PADDING = 5;

@Injectable({ providedIn: 'root' })
export class DiagramExportService {

  private document = inject(DOCUMENT);

  exportDiagram(diagramRoot: HTMLElement, { format, transparent, quality, additionalClasses }: DiagramExportOptions): Observable<Blob> {
    return defer(() => of(diagramRoot.cloneNode(true) as HTMLElement)).pipe(mergeMap(rootCopy => {
      const wrapper = this.wrapWithAbsolutePositionedWrapper(rootCopy);
      const diagramSvg = rootCopy.querySelector('.djs-parent > svg') as SVGElement;
      const viewport = diagramSvg.querySelector('g.viewport') as SVGGraphicsElement;

      additionalClasses.forEach(c => rootCopy.classList.add(c));
      this.removeOutlines(viewport);
      this.resetDiagramOffsetAndZoom(viewport);
      this.moveWrapperOutOfViewAndFitDiagram(wrapper, viewport);
      this.fixViewportPositioningWithNegativeCoordinates(viewport);

      if (transparent) {
        rootCopy.classList.add('transparent');
      }

      // https://github.com/bubkoo/html-to-image/issues/458
      return from(toCanvas(rootCopy)).pipe(
        mergeMap(canvas => from(canvasToBlob(canvas, { type: format, quality })).pipe(
          mergeMap(blob =>
            blob !== null
              ? of(blob)
              : throwError(() => new Error(`Failed to export diagram to '${format}'.`))
          ),
          finalize(() => canvas.remove()),
        )),
        finalize(() => wrapper.remove()),
      );
    }));
  }

  private wrapWithAbsolutePositionedWrapper(rootCopy: HTMLElement): HTMLElement {
    const wrapper: HTMLDivElement = this.document.createElement('div');
    wrapper.style.position = 'absolute';
    wrapper.appendChild(rootCopy);
    this.document.body.appendChild(wrapper);
    return wrapper;
  }

  private removeOutlines(viewport: SVGGraphicsElement): void {
    viewport.querySelectorAll('.djs-outline').forEach(outline => outline.remove());
  }

  private resetDiagramOffsetAndZoom(viewport: SVGGraphicsElement): void {
    viewport.setAttribute('transform', '');
  }

  private moveWrapperOutOfViewAndFitDiagram(wrapper: HTMLElement, viewport: SVGGraphicsElement): void {
    const { width: diagramWidth, height: diagramHeight } = viewport.getBoundingClientRect();
    const width = diagramWidth + 2 * EXPORT_PADDING;
    const height = diagramHeight + 2 * EXPORT_PADDING;
    wrapper.style.width = `${width}px`;
    wrapper.style.height = `${height}px`;
    wrapper.style.left = `${-width * 2}px`;
    wrapper.style.top = `${-height * 2}px`;
  }

  private fixViewportPositioningWithNegativeCoordinates(viewport: SVGGraphicsElement): void {
    const { x, y } = viewport.getBBox();
    viewport.setAttribute('transform', `translate(${EXPORT_PADDING - x}, ${EXPORT_PADDING - y})`);
  }
}
