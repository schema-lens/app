import { ValidatorFn, Validators } from '@angular/forms';

export const dataModelCommentValidators = (): ValidatorFn[] => [
  Validators.maxLength(1000),
];
