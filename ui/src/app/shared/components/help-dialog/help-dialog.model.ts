export interface HelpDialogData {
  titleKey: string;
  sections: HelpSection[];
}

export interface HelpSection {
  titleKey: string;
  icon?: string;
  contentKey?: string;
  shortcuts?: HelpShortcut[];
}

export interface HelpShortcut {
  keysKey: string;
  descriptionKey: string;
}
