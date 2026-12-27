import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, Validators } from '@angular/forms';
import { distinctUntilChanged, map, startWith } from 'rxjs';
import { DataModelDataTypeMapping } from '../../models/data-model-data-type.model';
import { dataModelCheckConstraintNamePatternValidators } from '../../validators/data-model-constraint-name-pattern.validators';

export function createDataTypeMappingControls(mapping?: DataModelDataTypeMapping) {
  const physicalDataType = new FormControl(mapping?.physicalDataType ?? '', {
    nonNullable: true,
    validators: Validators.maxLength(38),
  });
  const checkConstraint = new FormControl(mapping?.checkConstraint ?? null);
  const checkConstraintNamePattern = new FormControl(
    mapping?.checkConstraintNamePattern ?? null,
    dataModelCheckConstraintNamePatternValidators(),
  );

  physicalDataType.valueChanges.pipe(
    startWith(physicalDataType.value),
    map(value => value.trim().length > 0),
    distinctUntilChanged(),
    takeUntilDestroyed(),
  ).subscribe(hasPhysicalType => {
    for (const control of [checkConstraint, checkConstraintNamePattern]) {
      if (hasPhysicalType) {
        control.enable({ emitEvent: false });
      } else {
        control.disable({ emitEvent: false });
      }
    }
  });

  return { physicalDataType, checkConstraint, checkConstraintNamePattern };
}

export function dataTypeMappingFromForm(
  dbSystem: DataModelDataTypeMapping['dbSystem'],
  value: Omit<DataModelDataTypeMapping, 'dbSystem'>,
): DataModelDataTypeMapping | null {
  const physicalDataType = value.physicalDataType.trim();
  if (!physicalDataType) {
    return null;
  }

  return {
    dbSystem,
    physicalDataType,
    checkConstraint: value.checkConstraint?.trim() || null,
    checkConstraintNamePattern: value.checkConstraintNamePattern || null,
  };
}
