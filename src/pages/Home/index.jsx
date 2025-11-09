import Header from '@/components/Header';
import { Carousel, Button } from 'antd';
import { useModel, history } from '@umijs/max';
import { act, useEffect, useRef, useState } from 'react';
import PicSliderHome from '@/components/PicSliderHome';
import style from './index.scss';

const videoList = [
  { url: require('./source/jbxr.mp4') },
  { url: require('./source/jzgz.mp4') },
  { url: require('./source/jzxr.mp4') },
  { url: require('./source/gdgn.mp4') }
]

const img_list = [
  {
    desc: '大鸟瞰渲染/城市鸟瞰 | 本来一周的活，10分钟搞定！太舒服了',
    forge: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/forge1.jpg',
    back: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/back1.png',
    tipsColor: { color: '#000' },
    path: '/birdsViewRender',
  },
  {
    desc: '家装渲染/客厅/现代轻奢 | 真的可以做到ai免费出效果图了，客户直接签单',
    forge: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/forge2.png',
    back: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/back2.png',
    path: '/indoorRender',
  },
  {
    desc: '建筑渲染/别墅/风格4 | 涂抹旧房，专门用来做旧房改造，拿捏甲方',
    forge: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/forge3.jpg',
    back: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/back3.png',
    tipsColor: { color: '#000' },
    path: '/architecturalRender',
  },
  {
    desc: '室内彩平图 | ai出图后，简单ps下，大功告成',
    forge: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/forge4.jpg',
    back: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/back4.png',
    path: '/colorFlatPicture',
  },
  {
    desc: '家装渲染/客厅/现代轻奢 | 涂抹地板，让地板变瓷砖，客户想看啥就看啥',
    forge: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/source/forge5.jpg',
    back: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/back5.png',
    path: '/indoorRender',
  },
  {
    desc: '建筑渲染/异形建筑/风格3 | 毕业设计，成功出图，哈哈哈',
    forge: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/forge6.jpg',
    back: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/back6.png',
    path: '/architecturalRender',
  },
  {
    desc: '效果图洗图 | 找点图洗一下，变成自己的图发抖音，全是客户私信',
    forge: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/forge7.jpg',
    back: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/back7.png',
    path: '/architecturalXitu',
  },
  {
    desc: '建筑渲染/办公楼/风格1 | 办公楼分类下的风格1，yyds',
    forge: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/forge8.jpg',
    back: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/back8.png',
    path: '/architecturalRender',
  },
  {
    desc: '总彩平图 | 这个真是太便利了',
    forge: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/forge9.jpg',
    back: 'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/%E9%A6%96%E9%A1%B5/back9.png',
    path: '/allPlan',
  },
];

const dots = [
  { id: 1, name: '局部修改', icon: 'bmgl' },
  { id: 2, name: '家装工装', icon: 'nkxr' },
  { id: 3, name: '建筑渲染', icon: 'gzxr' },
  { id: 4, name: '更多功能', icon: 'yjkt' }
]

const Home = () => {
  const carousel = useRef(null);
  const videoDiv = useRef(null)
  const [active, setActive] = useState(0)

  const jump = () => {
    if (active < videoList.length - 1) {
      carousel.current.goTo(active + 1)
      setActive(active => active + 1)
    } else {
      carousel.current.goTo(0)
      setActive(0)
    }
  }

  const handleVideo = () => {
    videoDiv.current = document.querySelector('#videoArea .slick-current video')
    if (videoDiv.current) {
      videoDiv.current.play()
    }
    videoDiv.current.addEventListener('ended', jump)
  }

  useEffect(() => {
    handleVideo()
    return () => {
      videoDiv.current.removeEventListener('ended', jump)
    }
  }, [active])
  return (
    <>
      <Header />
      <div className={style.content}>
        <div className={style.topArea}>
          <div className={style.left}>
            <div className={style.title}>
              室内建筑AI应用社区
            </div>
            <ul className={style.advantage}>
              <li>适合人群：室内、建筑、景观、软件设计</li>
              <li>核心功能：快速出意向图，无论是简单手绘、模型草图或者实景拍摄后，AI补充风格细节，百种风格任意选择</li>
              <li>主要场景：客户意向沟通迅速签单，效果图风格迁移，模型细节提升等</li>
            </ul>
            <Button type='primary' className={style.startBtn} onClick={() => location.href = '/list'}>开启AI渲染</Button>
            <div className={style.status}>
              <div className={style.desc}>
                <div className={style.num}>10W+</div>
                <div className={style.name}>设计师</div>
              </div>
              <div className={style.desc}>
                <div className={style.num}>10S/张</div>
                <div className={style.name}>渲染速度</div>
              </div>
              <div className={style.desc}>
                <div className={style.num}>400W+</div>
                <div className={style.name}>渲染作品</div>
              </div>
              <div className={style.desc}>
                <div className={style.num}>28+</div>
                <div className={style.name}>设计公司</div>
              </div>
            </div>
          </div>
          <div className={style.right} id='videoArea'>
            <Carousel ref={carousel} dots={false}>
              {videoList.map((item, i) => {
                return (
                  <div className={style.videoItem} key={i}>
                    <video src={item.url} muted />
                  </div>
                );
              })}
            </Carousel>
            <div className={style.dots}>
              {
                dots.map(item => {
                  return (
                    <div
                      className={`${style.dotsDet} ${item.id === active + 1 ? style.dotsDetActive : ''}`}
                      onClick={() => {
                        videoDiv.current.pause()
                        carousel.current.goTo(item.id - 1)
                        setTimeout(() => {
                          setActive(item.id - 1)
                        }, 0)
                      }}
                    >
                      <img src={`/imgs/home/${item.id === active + 1 ? item.icon + '_active' : item.icon}.png`} />
                      <span>{item.name}</span>
                    </div>
                  )
                })
              }
            </div>
          </div>
        </div>
        <div className={style.previewArea}>
          <div className={style.title}>
            任意图片10s渲染
          </div>
          <div className={style.imgsArea}>
            {
              img_list.map(item => {
                const type = item.desc?.split(' | ')?.[0] || ''
                const val = item.desc?.split(' | ')?.[1] || ''
                return (
                  <div className={style.imgDet}>
                    <PicSliderHome
                      back={item.back}
                      forge={item.forge}
                      width={434}
                      height={412}
                      tipsColor={item.tipsColor}
                    />
                    <div className={style.desc}>
                      <span className={style.type}>{type}</span>
                      <span className={style.split}></span>
                      <span className={style.val}>{val}</span>
                    </div>
                    <Button
                      type='primary'
                      className={style.start}
                      onClick={() => window.open(item.path + '?img=' + item.forge)}
                    >开启渲染</Button>
                  </div>
                )
              })
            }
          </div>
        </div>
      </div>
    </>
  );
};

export default Home;
