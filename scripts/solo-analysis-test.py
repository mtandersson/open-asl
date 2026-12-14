"""Reader fixtures only. Does not launch the game."""
import runpy, unittest
from pathlib import Path
summarize=runpy.run_path(str(Path(__file__).with_name('solo-analysis-read.py')))['summarize']

def rows(a,b,label):
    common={'v':1,'id':label}
    before={'met':False,'gap':1,'route':'quota-short'}
    after={'met':True,'gap':0,'route':'buildings'}
    return [{**common,'kind':'start','source':'fixture:a;diagnostic-bundle:b','job':{'map':'s19','seed':'example','am':a,'ge':b},'objective':before},
        {**common,'kind':'phase','turn':4,'phase':'APh','actor':'am','from':1,'to':2,
         'changes':{'am.recovered':1},'actions':{'am.advance':1,'am.endPhase':1},'objective':after},
        {**common,'kind':'end','steps':2,'winner':'am','objective':after}]

class Reader(unittest.TestCase):
    def test_pair(self):
        r=summarize(rows(20,16,'a')+rows(16,20,'b'),20)
        self.assertEqual(r['pairs'][0]['amThenGe'],{'win/loss':1})
        self.assertEqual(r['bySeat'][0]['counts']['am.recovered'],1)
        self.assertEqual(r['clues'][1]['delta'],{'gap':-1})
        self.assertEqual(r['clues'][1]['outcome'],'loss')
        self.assertEqual(r['clues'][1]['reason'],'objective-flip')
        self.assertEqual(r['clues'][1]['seed'],'example')
    def test_revision(self):
        first=rows(20,16,'a')
        for other in ['fixture:c;diagnostic-bundle:b','fixture:a;diagnostic-bundle:d','',None]:
            second=rows(16,20,'b')
            second[0]['source']=other
            with self.assertRaises(ValueError): summarize(first+second,20)
        self.assertEqual(summarize(first,20)['source'],first[0]['source'])
    def test_partial(self):
        self.assertEqual(summarize(rows(20,16,'a'),20)['pairs'][0]['amThenGe'],{'unpaired':1})
    def test_reject(self):
        first=rows(20,16,'a')
        for bad in [first[:-1],first+first,first+rows(20,16,'c'),first[:1]+first[2:]]:
            with self.assertRaises(ValueError): summarize(bad,20)
if __name__=='__main__': unittest.main()
