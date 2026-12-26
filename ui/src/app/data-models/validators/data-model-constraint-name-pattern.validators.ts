import { ValidatorFn, Validators } from '@angular/forms';

const TABLE_PATTERN = /^(?![\d_$#])(?=.*\{table})([\w$#]|\{table})+$/;
const RELATIONSHIP_PATTERN = /^(?![\d_$#])(?=.*\{table})([\w$#]|\{(referenced_)?table})+$/;

export const dataModelTableConstraintNamePatternValidators = (): ValidatorFn[] => [
  Validators.required,
  Validators.maxLength(128),
  Validators.pattern(TABLE_PATTERN),
];

export const dataModelRelationshipConstraintNamePatternValidators = (): ValidatorFn[] => [
  Validators.required,
  Validators.maxLength(128),
  Validators.pattern(RELATIONSHIP_PATTERN),
];
