import { createCn } from 'cn/config'

export const cn = createCn({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: ['caption', 'label', 'body', 'section', 'kpi-sm', 'kpi', 'page', 'answer', 'mark'],
        },
      ],
    },
  },
})
