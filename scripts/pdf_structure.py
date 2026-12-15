"""Independent conservative qpdf JSON inspection of synthetic grading outputs."""
import json
import re

BLOCKED_KEYS = frozenset('/A /AA /OpenAction /JS /JavaScript /AcroForm /XFA /EmbeddedFiles /EF /AF /RichMedia /Launch /URI /SubmitForm /ImportData /Collection /Names /Perms /Encrypt /OPI /OutputIntents'.split())
BLOCKED_NAMES = frozenset('/Crypt /JPXDecode /JBIG2Decode /BrotliDecode /JavaScript /Launch /GoTo /GoToR /GoToE /URI /SubmitForm /ImportData /Rendition /RichMedia /Movie /Sound /FileAttachment /EmbeddedFile /Filespec /Action /Widget /Link /Screen /3D /Named /Hide /SetOCGState /ResetForm /Thread /Trans /GoTo3DView /ICCBased'.split())


def check_structure(raw):
    def require(ok):
        if not ok:
            raise ValueError('Independent PDF structure rejected')
    require(isinstance(raw, bytes) and 0 < len(raw) <= 16 * 1024 * 1024)
    def unique(pairs):
        result = {}
        for key, value in pairs:
            require(key not in result)
            result[key] = value
        return result
    data = json.loads(raw, object_pairs_hook=unique)
    require(isinstance(data, dict))
    q = data.get('qpdf')
    require(isinstance(q, list) and len(q) == 2)
    header, objects = q
    require(isinstance(header, dict) and header.get('jsonversion') == 2)
    require(isinstance(objects, dict) and 2 <= len(objects) <= 100000 and 'trailer' in objects)
    trailer = objects['trailer']
    require(isinstance(trailer, dict) and isinstance(trailer.get('value'), dict))
    root = trailer['value'].get('/Root')
    require(isinstance(root, str) and re.fullmatch(r'[1-9][0-9]* [0-9]+ R', root))
    catalog = objects.get('obj:' + root)
    require(isinstance(catalog, dict) and isinstance(catalog.get('value'), dict) and catalog['value'].get('/Type') == '/Catalog')
    count = 0
    def walk(value, depth=0):
        nonlocal count
        count += 1
        require(depth <= 100 and count <= 1000000)
        if isinstance(value, dict):
            for key, child in value.items():
                require(key.startswith('/') and key not in BLOCKED_KEYS)
                if key == '/Annots':
                    require(child == [])
                walk(child, depth + 1)
        elif isinstance(value, list):
            for child in value:
                walk(child, depth + 1)
        elif isinstance(value, str):
            require(value not in BLOCKED_NAMES)
    for key, obj in objects.items():
        require(key == 'trailer' or re.fullmatch(r'obj:[1-9][0-9]* [0-9]+ R', key))
        require(isinstance(obj, dict))
        if set(obj) == {'value'}:
            walk(obj['value'])
        elif set(obj) == {'stream'} and key != 'trailer':
            stream = obj['stream']
            require(isinstance(stream, dict) and set(stream) == {'dict'} and isinstance(stream['dict'], dict))
            require(not {'/F', '/FFilter', '/FDecodeParms'} & stream['dict'].keys())
            walk(stream['dict'])
        else:
            require(False)
    return True


def self_test():
    def fixture():
        return {'qpdf': [{'jsonversion': 2}, {'obj:1 0 R': {'value': {'/Type': '/Catalog', '/Pages': '2 0 R'}}, 'obj:2 0 R': {'value': {'/Type': '/Pages', '/Kids': [], '/Count': 0}}, 'obj:3 0 R': {'stream': {'dict': {'/Filter': '/FlateDecode'}}}, 'trailer': {'value': {'/Root': '1 0 R'}}}]}
    def verify(data):
        return check_structure(json.dumps(data).encode())
    assert verify(fixture())
    good = fixture()
    good['qpdf'][1]['obj:2 0 R']['value']['/Annots'] = []
    assert verify(good)
    good['qpdf'][1]['obj:2 0 R']['value']['/Title'] = 'u:/JavaScript'
    assert verify(good)
    cases = []
    for key in sorted(BLOCKED_KEYS):
        data = fixture()
        data['qpdf'][1]['obj:2 0 R']['value'][key] = None
        cases.append(data)
    for name in sorted(BLOCKED_NAMES):
        data = fixture()
        data['qpdf'][1]['obj:99 0 R'] = {'value': {'/Filter': [name]}}
        cases.append(data)
    for key in ['/F', '/FFilter', '/FDecodeParms']:
        data = fixture()
        data['qpdf'][1]['obj:3 0 R']['stream']['dict'][key] = 'u:synthetic'
        cases.append(data)
    data = fixture(); data['qpdf'][1]['obj:2 0 R']['value']['/Annots'] = ['4 0 R']; cases.append(data)
    data = fixture(); data['qpdf'][0]['jsonversion'] = 1; cases.append(data)
    data = fixture(); data['qpdf'][1]['trailer']['value']['/Root'] = '9 0 R'; cases.append(data)
    data = fixture(); data['qpdf'][1]['obj:3 0 R']['stream']['data'] = 'synthetic'; cases.append(data)
    data = fixture(); data['qpdf'][1]['obj:3 0 R'] = {'unknown': {}}; cases.append(data)
    for data in cases:
        try:
            verify(data)
        except ValueError:
            continue
        raise AssertionError('Unsafe fixture accepted')
    for raw in [b'', b'{', b'{"qpdf":[],"qpdf":[]}']:
        try:
            check_structure(raw)
        except ValueError:
            continue
        raise AssertionError('Invalid JSON fixture accepted')
    return len(cases) + 6


if __name__ == '__main__':
    print('Independent synthetic structure checks:', self_test())
