import { Pipe, PipeTransform } from '@angular/core';

/** Shows only the last digits of an account number: 0100482194 -> •••• 2194 */
@Pipe({ name: 'mask', standalone: true })
export class MaskPipe implements PipeTransform {
  transform(value: string, visible = 4): string {
    return `•••• ${value.slice(-visible)}`;
  }
}
