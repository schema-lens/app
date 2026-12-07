import { HelpDialogData, HelpShortcut } from '../../shared/components/help-dialog/help-dialog.model';

const HELP_KEY = 'DATA_MODEL.MODELER.HELP';

const shortcut = (section: string, name: string): HelpShortcut => ({
  keysKey: `${HELP_KEY}.${section}.${name}.KEYS`,
  descriptionKey: `${HELP_KEY}.${section}.${name}.DESCRIPTION`,
});

export const DATA_MODELER_HELP: HelpDialogData = {
  titleKey: `${HELP_KEY}.TITLE`,
  sections: [
    {
      titleKey: `${HELP_KEY}.KEYBOARD.TITLE`,
      icon: 'keyboard',
      contentKey: `${HELP_KEY}.KEYBOARD.DESCRIPTION`,
      shortcuts: [
        shortcut('KEYBOARD', 'DELETE'),
        shortcut('KEYBOARD', 'ESCAPE'),
        shortcut('KEYBOARD', 'ZOOM'),
        shortcut('KEYBOARD', 'SCROLL_HORIZONTAL'),
        shortcut('KEYBOARD', 'DISABLE_SNAPPING'),
        shortcut('KEYBOARD', 'ADD_BENDPOINT'),
      ],
    },
    {
      titleKey: `${HELP_KEY}.MOUSE.TITLE`,
      icon: 'mouse',
      shortcuts: [
        shortcut('MOUSE', 'SELECT'),
        shortcut('MOUSE', 'UNSELECT'),
        shortcut('MOUSE', 'PAN'),
        shortcut('MOUSE', 'SCROLL'),
        shortcut('MOUSE', 'MOVE_NODE'),
        shortcut('MOUSE', 'RESIZE_NODE'),
        shortcut('MOUSE', 'ROUTE_EDGE'),
      ],
    },
    {
      titleKey: `${HELP_KEY}.RELATIONSHIPS.TITLE`,
      icon: 'add_link',
      contentKey: `${HELP_KEY}.RELATIONSHIPS.DESCRIPTION`,
    },
    {
      titleKey: `${HELP_KEY}.LAYOUT.TITLE`,
      icon: 'save',
      contentKey: `${HELP_KEY}.LAYOUT.DESCRIPTION`,
    },
  ],
};
