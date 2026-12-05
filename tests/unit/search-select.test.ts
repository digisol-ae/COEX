import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Select } from '@/components/ui';
import { SearchSelect } from '@/components/ui/search-select';

describe('search selection progressive enhancement', () => {
  it('keeps a required named native field and its controlled selection before hydration', () => {
    const html = renderToStaticMarkup(
      createElement(
        Select,
        {
          searchable: true,
          name: 'clientId',
          value: 'north',
          required: true,
        },
        [
          createElement('option', { key: 'empty', value: '' }, 'Choose client'),
          createElement('option', { key: 'north', value: 'north' }, 'North Clinic'),
        ],
      ),
    );
    expect(html).toContain('<select');
    expect(html).toContain('name="clientId"');
    expect(html).toContain('required=""');
    expect(html).toContain('value="north" selected=""');
    expect(html).not.toContain('type="hidden"');
    expect(html).not.toContain('searchable=');
  });

  it('retains multiple values and disabled groups in the server-rendered form', () => {
    const html = renderToStaticMarkup(
      createElement(
        SearchSelect,
        {
          searchable: true,
          name: 'memberIds',
          multiple: true,
          defaultValue: ['ayesha', 'omar'],
        },
        [
          createElement('option', { key: 'ayesha', value: 'ayesha' }, 'Ayesha'),
          createElement('option', { key: 'omar', value: 'omar' }, 'Omar'),
          createElement(
            'optgroup',
            { key: 'disabled', label: 'Unavailable', disabled: true },
            createElement('option', { value: 'closed' }, 'Closed account'),
          ),
        ],
      ),
    );
    expect(html).toContain('name="memberIds" multiple=""');
    expect(html).toContain('value="ayesha" selected=""');
    expect(html).toContain('value="omar" selected=""');
    expect(html).toContain('<optgroup label="Unavailable" disabled=""');
  });
});
