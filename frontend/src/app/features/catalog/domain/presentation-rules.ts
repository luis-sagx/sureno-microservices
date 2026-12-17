import { Presentation } from '../models/catalog.models';

export type PresentationType = Presentation['tipo'];

export function getAllowedPresentations(
  presentations: Presentation[],
  isApprovedBusiness: boolean,
): Presentation[] {
  const active = presentations.filter((presentation) => presentation.activo);
  if (isApprovedBusiness) return active.filter((presentation) => presentation.tipo === 'CAJA');
  return active.sort((left, right) => Number(left.tipo === 'CAJA') - Number(right.tipo === 'CAJA'));
}

export function presentationLabel(presentation: Presentation): string {
  return presentation.tipo === 'UNIDAD' ? 'Unidad' : `Caja de ${presentation.unidades_por_presentacion}`;
}

export function selectPresentation(
  allowed: Presentation[],
  requestedType: PresentationType | undefined,
  defaultType: PresentationType,
): Presentation | undefined {
  return allowed.find((presentation) => presentation.tipo === requestedType) ??
    allowed.find((presentation) => presentation.tipo === defaultType) ??
    allowed[0];
}
