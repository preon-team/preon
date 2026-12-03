"""Read saved Office content without Office automation or executing macros."""
import io
import json
import sys
import zipfile
import xml.etree.ElementTree as ET

sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
S = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
P = '{http://schemas.openxmlformats.org/package/2006/relationships}'

def read(data, kind):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if len(z.infolist()) > 5000 or sum(i.file_size for i in z.infolist()) > 60_000_000:
            raise ValueError('압축 해제 크기가 제한을 넘습니다.')
        def xml(name):
            raw = z.read(name)
            if b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper():
                raise ValueError('외부 XML 선언은 허용하지 않습니다.')
            return ET.fromstring(raw)
        if kind == 'docx':
            root = xml('word/document.xml')
            paragraphs = []
            for p in root.iter(W + 'p'):
                text = ''.join(n.text or '' for n in p.iter(W + 't'))
                if text.strip(): paragraphs.append({'paragraph': len(paragraphs) + 1, 'text': text})
            return {'text': '\n'.join(f"[문단 {p['paragraph']}] {p['text']}" for p in paragraphs), 'metadata': {'format': 'docx', 'paragraphs': paragraphs, 'savedOnly': True}}
        strings = []
        if 'xl/sharedStrings.xml' in z.namelist():
            strings = [''.join(t.text or '' for t in n.iter(S + 't')) for n in xml('xl/sharedStrings.xml')]
        relationships = {n.attrib['Id']: n.attrib['Target'] for n in xml('xl/_rels/workbook.xml.rels')}
        sheets = []
        for sheet in xml('xl/workbook.xml').iter(S + 'sheet'):
            target = relationships.get(sheet.attrib.get(R + 'id'), '')
            if target.startswith('/'): path = target.lstrip('/')
            else: path = 'xl/' + target
            if '..' in path.split('/') or not path.startswith('xl/'): raise ValueError('잘못된 워크시트 경로입니다.')
            cells = []
            for c in xml(path).iter(S + 'c'):
                value = c.find(S + 'v'); value = value.text if value is not None else None
                if c.attrib.get('t') == 's' and value is not None: value = strings[int(value)]
                if c.attrib.get('t') == 'inlineStr': value = ''.join(n.text or '' for n in c.iter(S + 't'))
                formula = c.find(S + 'f')
                if value is not None or formula is not None:
                    cells.append({'cell': c.attrib.get('r'), 'value': value, 'formula': formula.text if formula is not None else None, 'missingCachedValue': formula is not None and value is None})
                if len(cells) > 50000: raise ValueError('셀 수 제한을 넘습니다.')
            sheets.append({'sheet': sheet.attrib['name'], 'cells': cells})
        lines = []
        for sheet in sheets:
            for c in sheet['cells']:
                lines.append(f"[{sheet['sheet']}!{c['cell']}] 값={c['value']}" + (f" 수식={c['formula']}" if c['formula'] else ''))
        return {'text': '\n'.join(lines), 'metadata': {'format': 'xlsx', 'sheets': sheets, 'savedOnly': True, 'formulasCalculated': False, 'needsRecalculation': any(c['missingCachedValue'] for s in sheets for c in s['cells'])}}

if __name__ == '__main__':
    try:
        result = read(sys.stdin.buffer.read(16_000_000), sys.argv[1])
        if len(result['text']) > 500_000: raise ValueError('본문이 너무 깁니다. 과제에 필요한 범위를 분리해 주세요.')
        print(json.dumps(result, ensure_ascii=False))
    except Exception as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(1)
