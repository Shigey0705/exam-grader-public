"""Independent Poppler/stdlib verification of synthetic output (CI only)."""
import csv, io, json, pathlib, subprocess, sys, xml.etree.ElementTree as ET, zipfile
from pdf_structure import check_structure, self_test
self_test()
root=pathlib.Path(sys.argv[1])
expected=json.loads((root/"expected.json").read_text())
qs=expected["template"]["questions"]
def run(*args):
    return subprocess.run(args,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=30).stdout
def ppm(path):
    magic,dims,depth,pixels=path.read_bytes().split(b"\n",3)
    assert magic==b"P6" and depth==b"255"
    w,h=map(int,dims.split())
    assert len(pixels)==w*h*3
    return w,h,pixels
def rect(r,s):
    x,y,X,Y=r["rect"]; dx,dy=s["dx"],s["dy"]
    return x+dx,842-(Y+dy),X+dx,842-(y+dy)
def verify_pixels(before,after,regions):
    w,h,a=before; W,H,b=after
    assert (w,h)==(W,H)==(595,842)
    for y in range(h):
        spans=sorted((max(0,x-2),min(w,X+2)) for x,t,X,T in regions if t-2<=y<T+2)
        cursor=0
        for x,X in spans:
            assert a[(y*w+cursor)*3:(y*w+x)*3]==b[(y*w+cursor)*3:(y*w+x)*3],"unexpected pixels before mark"
            cursor=max(cursor,X)
        assert a[(y*w+cursor)*3:(y*w+w)*3]==b[(y*w+cursor)*3:(y*w+w)*3],"unexpected pixels after mark"
    for x,y,X,Y in regions:
        count=0
        for yy in range(y,Y):
            q=b[(yy*w+x)*3:(yy*w+X)*3]
            count+=sum(r>130 and g<100 and bl<100 for r,g,bl in zip(q[::3],q[1::3],q[2::3]))
        assert count>5,"red marks absent"
def verify_text(pdf,s,row,regions):
    tree=ET.fromstring(run("pdftotext","-bbox",str(pdf),"-"))
    words=[(el.text or "",float(el.attrib["xMin"]),float(el.attrib["yMin"]),float(el.attrib["xMax"]),float(el.attrib["yMax"])) for el in tree.iter() if el.tag.split("}")[-1]=="word"]
    plain=[v[0] for v in words]
    assert s["id"] in plain and "SYNTHETIC" in plain, "wrong student identity"
    values=[str(row[q["id"]]) if row[q["id"]]>0 else None for q in qs]+[str(sum(row.values()))+"/20"]
    for box,val in zip(regions,values):
        if val is None: continue
        x,y,X,Y=box
        assert any(word==val and x-2<=a<=X+2 and y-2<=b<=Y+2 and c<=X+2 and d<=Y+2 for word,a,b,c,d in words),("score text absent",s["id"],val,words)
with zipfile.ZipFile(root/"graded.zip") as z:
    assert z.testzip() is None
    names={f"student-{i+1:03d}-{s['id']}.pdf" for i,s in enumerate(expected["students"])}
    assert set(z.namelist())==names|{"grades.csv"}
    table=list(csv.DictReader(io.StringIO(z.read("grades.csv").decode("utf-8-sig"))))
    assert len(table)==120
    run("pdftoppm","-r","72",str(root/"source.pdf"),str(root/"source"))
    source_images=sorted(root.glob("source-*.ppm"))
    assert len(source_images)==120
    for i,(s,row,csvrow) in enumerate(zip(expected["students"],expected["scores"],table)):
        name=f"student-{i+1:03d}-{s['id']}.pdf"
        assert csvrow["学籍番号"]==s["id"] and csvrow["氏名"]==s["name"]
        assert csvrow["合計"]==str(sum(row.values())) and csvrow["満点"]=="20"
        assert csvrow["知識・技能"]==str(row["q-1"]+row["q-3"]) and csvrow["思考・判断・表現"]==str(row["q-2"])
        assert all(csvrow["問題 "+q["label"]]==str(row[q["id"]]) for q in qs)
        assert csvrow["PDFファイル名"]==name
        pdf=root/"graded-one.pdf";pdf.write_bytes(z.read(name))
        run("pdftoppm","-r","72","-singlefile",str(pdf),str(root/"graded-one"))
        regions=[rect(q["regions"]["mark"],s) for q in qs]+[rect(expected["template"]["regions"]["total"],s)]
        verify_pixels(ppm(source_images[i]),ppm(root/"graded-one.ppm"),regions)
        verify_text(pdf,s,row,regions)
        run("qpdf","--check",str(pdf))
        assert not run("pdfinfo","-js",str(pdf)).strip(),"JavaScript unexpectedly reported"
        check_structure(run("qpdf","--json=2","--json-key=qpdf","--json-stream-data=none",str(pdf)))
print("Independent Poppler verification: 120/120 PDF identity, score text position, red regions and original pixels outside marks; 120/120 CSV records, ZIP CRC and independent qpdf JSON structure checks: PASS")
