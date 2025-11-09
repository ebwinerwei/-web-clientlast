import { useState, useEffect, useRef } from 'react';
import {
  Select,
  Slider,
  InputNumber,
  Popover,
  Tabs,
  Tag,
  Input,
  Tooltip,
  Upload,
  message,
} from 'antd';
import Header from '@/components/Header';
import { ArrowLeftOutlined, QuestionCircleOutlined, DownOutlined } from '@ant-design/icons';
import COS from '@/components/Cos';
import { ActionRightTickets, ActionRightTickets_Small } from '@/components/ActionRightTickets';
import ImgEditor from '@/components/ImgEditor';
import { arch_prompt } from '@/config/prompts';
import { useModel, history, useLocation } from '@umijs/max';
import { useInterval, useDebounceFn } from 'ahooks';
import { startTask, getTaskByTaskId } from '@/services/ant-design-pro/api';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import dayjs from 'dayjs';
import './index.scss';

const { TextArea } = Input;
const { TabPane } = Tabs;
const { Dragger } = Upload;

const atmosphere_list = [
  { label: '不限定', value: '' },
  { label: '晴朗', value: 'sunny' },
  { label: '下雨', value: '(Rain scenery: 1.5), reflection, rainny,rain, humidity' },
  { label: '雾气', value: '(mist,fog: 1.5)' },
  { label: '下雪', value: '(Snow scenery: 1.5)' },
  { label: '黄昏', value: '(Dusk, golden hour: 1.5)' },
  {
    label: '灯光',
    value: '(in the night, Astral: 1.5)',
  },
];

const environment_list = [
  { label: '不限定', value: '' },
  { label: '城市街区', value: '(in the City, city park: 1.3)' },
  { label: '森林', value: '(The forest, the building in the forest: 1.3)' },
  { label: '湖边', value: '(The lake, the building on the lake: 1.3)' },
  { label: '海边', value: '(The sea, the beach, the buildings by the sea: 1.3)' },
  { label: '乡村', value: '(Countryside, rape flower fields, beautiful landscape: 1.3)' },
  { label: '山下', value: '(The mountains, the buildings in the mountains: 1.3)' },
];

const Draw = () => {
  const imgEditorRef = useRef(null);
  const maskRef = useRef(null);
  const maskData = useRef(null);
  const baseImgRef = useRef(null);
  const {
    allClassify,
    tickets,
    get_tickets,
    set_result_imgs,
    start_img,
    set_start_img,
    result_single_img,
    set_result_single_img,
    set_function_page,
    check_history_data,
  } = useModel('global');
  const { setShowRechargeModal, userInfo } = useModel('loginModel');
  const {
    show_start_tab,
    set_show_start_tab,
    open,
    setOpen,
    cnStrength,
    set_cnStrength,
    promptTxt,
    setPromptTxt,
    style_img,
    set_style_img,
    upload_img,
    set_upload_img,
    upload_show_img,
    set_upload_show_img,
    task_id,
    set_task_id,
    queue_num,
    set_queue_num,
    interval,
    setInterval,
    has_start,
    set_has_start,
    classifyId3,
    set_classifyId3,
    classifyId2,
    set_classifyId2,
    classifyId2_index,
    set_classifyId2_index,
    view,
    set_view,
    lock,
    set_lock,
    ignoreWordAndImage,
    set_ignoreWordAndImage,
    atmosphere,
    set_atmosphere,
    environment,
    set_environment,
  } = useModel('architecturalRenderModel');
  const { search } = useLocation();
  const searchParams = new URLSearchParams(search);
  const img = searchParams.get('img');

  useEffect(() => {
    get_tickets();
    if (!userInfo.userId) {
      message.info('请先登录');
      location.href = '/list';
      return;
    }

    if (img) {
      set_upload_img(img);
    }
  }, []);

  useEffect(() => {
    localStorage.removeItem('gpuId');
  }, []);

  useEffect(() => {
    console.log('check_history_data', check_history_data, img);
    console.log('classifyId2', classifyId2, classifyId3);
    if (check_history_data?.promptId) {
      set_upload_img(check_history_data.image);
      atmosphere_list.forEach((v) => {
        check_history_data.text = check_history_data.text.replaceAll(v.value, '');
      });
      environment_list.forEach((v) => {
        check_history_data.text = check_history_data.text.replaceAll(v.value, '');
      });
      setPromptTxt(check_history_data.text);
      set_lock(check_history_data.lock ?? 1);
      set_cnStrength(check_history_data.cnStrength);
      set_classifyId2(check_history_data.classifyId2 ?? allClassify[0]?.children?.[0]?.id);
      const index = allClassify[0]?.children.findIndex(
        (v) => v.id == check_history_data.classifyId2,
      );
      set_classifyId2_index(index);
      if (check_history_data.ipadapterImgage) {
        set_classifyId3(-1);
        set_style_img(check_history_data.ipadapterImgage.replace('https://', ''));
      } else {
        set_classifyId3(check_history_data.classifyId3);
      }
      if (check_history_data.mask) {
        maskData.current = 'https://' + check_history_data.mask;
      }
    } else {
      if (!classifyId2) {
        set_classifyId2(allClassify[0]?.children?.[0]?.id);
      }
      if (!classifyId3) {
        set_classifyId3(allClassify[0]?.children?.[0]?.children?.[0]?.id);
      }
      if (view == '') {
        set_view(allClassify[0]?.view?.[0]?.name);
      }
    }
  }, [allClassify, check_history_data, img]);

  const clear = useInterval(async () => {
    const res = await getTaskByTaskId({ taskId: task_id });
    if (res.data?.resultImg && res.data?.status == 1 && res.error.errorCode == 0) {
      // 运行完成
      const img_arr = res.data?.resultImg.split(';');
      set_start_img(`${upload_img}`);
      set_function_page(0);
      set_upload_img('');
      set_upload_show_img('');
      message.success('渲染完成');
      if (img_arr.length == 1) {
        set_result_single_img(img_arr[0]);
        history.push('/done2?id=' + task_id);
      } else {
        set_result_imgs(img_arr);
        history.push('/done2?id=' + task_id);
      }
      setInterval(undefined);
      set_has_start(false);
      return;
    }
    if (res.data.status == 2) {
      message.error('流程失败，请联系客服');
      setInterval(undefined);
      return;
    }
    if (res.data && res.error.errorCode == 0) {
      set_queue_num(res.data.number);
      return;
    }
    console.log('res', res);
  }, interval);

  const onChange = (newValue) => {
    set_cnStrength(newValue);
  };

  const promptContent = (
    <div className="popContainer">
      提示词（点击自动写入输入框）
      <Tabs defaultActiveKey="1" tabPosition={'top'} style={{ height: 220 }}>
        {arch_prompt.map((v, i) => {
          const id = String(i);
          return (
            <TabPane tab={`${v.category.zh}`} key={id}>
              <div className={'subPrompt'}>
                {v.subcategories.map((t) => {
                  return (
                    <Tag
                      key={t.en}
                      color="success"
                      style={{
                        fontSize: 18,
                        marginBottom: 8,
                        padding: '2px 12px',
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        if (promptTxt) {
                          const txt = promptTxt + `,${t.en}`;
                          setPromptTxt(txt);
                        } else {
                          setPromptTxt(`${t.en}`);
                        }
                      }}
                    >{`${t.en}`}</Tag>
                  );
                })}
              </div>
            </TabPane>
          );
        })}
      </Tabs>
    </div>
  );

  const customRequest = (option, type) => {
    console.log(option);
    const key = `${new Date().getTime()}_${option.file.size}_.${option.file.name.split('.').pop()}`;
    COS.uploadFile(
      {
        Bucket: 'evai-user-update-1313581156' /* 填入您自己的存储桶，必须字段 */,
        Region: 'ap-nanjing' /* 存储桶所在地域，例如ap-beijing，必须字段 */,
        Key: key /* 存储在桶里的对象键（例如1.jpg，a/b/test.txt），必须字段 */,
        Body: option.file /* 必须，上传文件对象，可以是input[type="file"]标签选择本地文件后得到的file对象 */,
        // 支持自定义headers 非必须
      },
      (err, data) => {
        console.log(err || data.Location);
        if (!data.Location) {
          message.error('图片上传失败');
          return;
        }
        if (type == 1) {
          set_style_img(data?.Location);
          set_classifyId3(-1);
        } else if (type == 2) {
          maskData.current = '';
          set_upload_img(`${data?.Location}`);
          const reader = new FileReader();
          reader.onload = function (event) {
            set_upload_show_img(event.target.result);
          };
          // 读取文件内容并将其转换为数据 URL
          reader.readAsDataURL(option.file);
        }
      },
    );
  };

  const { run: start_task } = useDebounceFn(
    async (num) => {
      if (!tickets || tickets == 0) {
        message.info('今日次数已用完');
        setShowRechargeModal(true);
        return;
      }
      if (has_start) {
        message.info('正在渲染中');
        return;
      }
      if (!upload_img) {
        message.info('请上传图片');
        return;
      }
      if (!userInfo.userId) {
        message.info('请先登录');
        return;
      }
      set_has_start(true);
      // 中式古建提示词hock
      let cn_txt = classifyId2 == 29 ? '(古朴庄严的中式建筑:1.3)' : '';
      const params = {
        num,
        lock: lock,
        image: baseImgRef.current.includes('http')
          ? baseImgRef.current
          : `https://${baseImgRef.current}`,
        maskUrl: maskRef.current.includes('http') ? maskRef.current : `https://${maskRef.current}`,
        text: [promptTxt, atmosphere, environment, cn_txt]
          .filter((v) => Boolean(v.length))
          .join(','),
        classifyId1: allClassify[0]?.id,
        classifyWord1: allClassify[0]?.name,
        classifyId2: classifyId2,
        classifyWord2: allClassify[0]?.children[classifyId2_index]?.name,
        cnStrength,
        ignoreWordAndImage: ignoreWordAndImage,
      };
      if (localStorage.getItem('gpuId')) {
        params.gpuId = localStorage.getItem('gpuId');
      }
      if (maskData.current) {
        params.mask = maskData.current;
      }
      if (classifyId3 == -1 && style_img) {
        params.ipadapterImgage = `https://${style_img}`;
      } else {
        params.classifyId3 = classifyId3;
        const classify2List = allClassify[0]?.children[classifyId2_index].children;
        const item = classify2List.find((v) => classifyId3 == v.id);
        params.classifyWord3 = item?.name;
      }
      const res = await startTask(params);
      if (res.error.errorCode == 0 && res.data?.taskId != null) {
        set_queue_num(res.data.queueNum);
        set_task_id(res.data.taskId);
        get_tickets();
        setInterval(3000);
      } else {
        set_has_start(false);
        if (res.error.errorCode == 1) {
          message.error(res.error.errorMsg);
          return;
        }
        if (res.data?.taskId == null) {
          message.error('任务发起失败，taskId为null');
        } else {
          message.error(res.error.errorMsg);
        }
      }
      console.log('res', res);
    },
    {
      wait: 500,
    },
  );

  const sortBy = (attr, rev) => {
    if (rev == undefined) {
      rev = 1;
    } else {
      rev ? 1 : -1;
    }
    return function (a, b) {
      a = Number(a[attr].replace(/\D/g, ''));
      b = Number(b[attr].replace(/\D/g, ''));
      if (a < b) {
        return rev * -1;
      }
      if (a > b) {
        return rev * 1;
      }
      return 0;
    };
  };

  return (
    <>
      <Header />
      <div className="architecturalRender">
        <div className="draw-left">
          <div
            className="draw-back"
            onClick={() => {
              location.href = '/list';
            }}
          >
            <ArrowLeftOutlined style={{ marginRight: 12, cursor: 'pointer' }} />
            <span>建筑灵感渲染</span>
          </div>
          <div className="space">
            <div className="space-title">空间：</div>
            <div className="select">
              <Select
                value={classifyId2}
                onChange={(e) => {
                  set_classifyId2(e);
                  const index = allClassify[0]?.children.findIndex((v) => v.id == e);
                  set_classifyId2_index(index);
                  set_classifyId3(allClassify[0]?.children?.[index]?.children?.[0]?.id);
                }}
                placeholder="请选择空间"
              >
                {allClassify[0]?.children.map((v) => {
                  return (
                    <Select.Option key={v.id} value={v.id}>
                      {v.name}
                    </Select.Option>
                  );
                })}
              </Select>
            </div>
          </div>
          <div className="style">
            <div className="title">出图风格：</div>
            <div className="style-content">
              <div className="style-item">
                {!style_img ? (
                  <Upload
                    name="image"
                    multiple={false}
                    maxCount={1}
                    showUploadList={false}
                    beforeUpload={(file) => {
                      const img_size = file.size / 1024 / 1024;
                      const isImg = file.type.includes('image');
                      console.log('file', file);
                      if (!isImg) {
                        message.error(`请上传图片`);
                        return false;
                      }
                      if (img_size > 10) {
                        message.info('图片大小不能超过10M哦');
                        return false;
                      }
                      return true;
                    }}
                    customRequest={(option) => customRequest(option, 1)}
                  >
                    <div className="item-wrapper">
                      <div className="plus">+</div>
                      <div className="plus-label">上传风格参考图</div>
                    </div>
                  </Upload>
                ) : (
                  <div className="style-item" onClick={() => set_classifyId3(-1)}>
                    <div className="item-wrapper">
                      <img src={`//${style_img}`} className="picture" />
                      {classifyId3 == -1 ? (
                        <div className="item-wrapper-active">
                          <i className="iconfont icon-tick" />
                        </div>
                      ) : null}
                      <div className="del" onClick={() => set_style_img('')}>
                        <img src={'/imgs/del.png'} className="del-icon" />
                      </div>
                    </div>
                    <div className="label">我的参考图</div>
                  </div>
                )}
              </div>
              {allClassify[0]?.children?.[classifyId2_index]?.children
                ?.sort(sortBy('name', 1))
                .map((v, i) => {
                  return (
                    <Popover
                      content={
                        <img
                          width={500}
                          src={
                            v.cover + '?imageMogr2/quality/90/format/jpg/interlace/1/thumbnail/512x'
                          }
                        />
                      }
                      placement="right"
                      title=""
                      key={v.cover}
                    >
                      <div
                        key={v.cover}
                        className="style-item"
                        onClick={() => {
                          set_classifyId3(v.id);
                        }}
                      >
                        <div className="item-wrapper">
                          <img
                            src={
                              v.cover +
                              '?imageMogr2/quality/90/format/jpg/interlace/1/thumbnail/512x'
                            }
                            className="picture"
                          />
                          {classifyId3 == v.id ? (
                            <div className="item-wrapper-active">
                              <i className="iconfont icon-tick" />
                            </div>
                          ) : null}
                        </div>
                        <div className="label">{v.name}</div>
                      </div>
                    </Popover>
                  );
                })}
            </div>
          </div>
          <div className="angle">
            <div className="space-title">氛围：</div>
            <div className="select">
              <Select
                value={atmosphere}
                onChange={(e) => set_atmosphere(e)}
                placeholder="请选择氛围"
              >
                {atmosphere_list.map((v) => {
                  return (
                    <Select.Option key={v.label} value={v.value}>
                      {v.label}
                    </Select.Option>
                  );
                })}
              </Select>
            </div>
          </div>
          <div className="angle">
            <div className="space-title">环境：</div>
            <div className="select">
              <Select
                value={environment}
                onChange={(e) => set_environment(e)}
                placeholder="请选择环境"
              >
                {environment_list.map((v) => {
                  return (
                    <Select.Option key={v.label} value={v.value}>
                      {v.label}
                    </Select.Option>
                  );
                })}
              </Select>
            </div>
          </div>
          <div className="tips">
            <div className="tip-title">
              <div className="label">提示词（可不填）：</div>
              <Popover
                trigger="click"
                placement="right"
                visible={open}
                content={promptContent}
                onVisibleChange={() => setOpen(!open)}
              >
                <div className="btn">
                  {`提示词库 `}&gt;<div className="btn_line"></div>
                </div>
              </Popover>
            </div>
            <div className="tip-content">
              {/* <Select
                defaultValue="兼顾提示词和风格"
                style={{
                  width: 180,
                  height: 40,
                }}
                value={ignoreWordAndImage}
                onChange={(e) => set_ignoreWordAndImage(e)}
                options={[
                  // {
                  //   value: false,
                  //   label: '兼顾提示词和风格',
                  // },
                  {
                    value: false,
                    label: '风格为主',
                  },
                  {
                    value: true,
                    label: '提示词为主',
                  },
                ]}
              />
              <div className="line" /> */}
              <div className="content">
                <TextArea
                  autoSize={{ minRows: 8, maxRows: 8 }}
                  value={promptTxt}
                  onChange={(e) => setPromptTxt(e.target.value)}
                  placeholder="请输入您需要的物件，以逗号隔开..."
                />
              </div>
            </div>
          </div>
        </div>
        <div className="draw-right">
          <div className="right-content">
            <div className="left">
              {upload_show_img || upload_img ? (
                <div className="pic-container">
                  <ImgEditor
                    ref={imgEditorRef}
                    initMask={maskData.current}
                    upload_show_img={upload_show_img}
                    upload_img={upload_img}
                  />
                  <img
                    src="/imgs/icon_sc.png"
                    className="del_icon"
                    onClick={() => {
                      set_upload_img('');
                      set_upload_show_img('');
                    }}
                  />
                  {has_start ? (
                    <div className="cover">
                      <img src={'/imgs/icon_zzxrz.png'} className="cover-icon" />
                      <div className="title">正在渲染中</div>
                      {Number(queue_num) <= 1 ? (
                        <div className="queue">正在执行你的任务，预计10秒完成</div>
                      ) : (
                        <div className="queue">{`（前方${
                          Number(queue_num) > 0 ? Number(queue_num) - 1 : 0
                        }人排队，预计${10 * Number(queue_num)}秒完成）`}</div>
                      )}
                      <div className="draw-tip">
                        每次渲染结果都是随机的哦，若渲染不满意，可多试几次
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="pic-container">
                  <Dragger
                    name="image"
                    multiple={false}
                    maxCount={1}
                    showUploadList={false}
                    beforeUpload={(file) => {
                      const img_size = file.size / 1024 / 1024;
                      const isImg = file.type.includes('image');
                      console.log('file', file);
                      if (!isImg) {
                        message.error(`请上传图片`);
                        return false;
                      }
                      if (img_size > 10) {
                        message.info('图片大小不能超过10M哦');
                        return false;
                      }
                      return true;
                    }}
                    customRequest={(option) => customRequest(option, 2)}
                  >
                    <div className="pic-container-inner">
                      <img src={'/imgs/icon_tpsc.png'} className="icon-draw" />
                      <div className="label">拖动底图到此处或点击上传图片</div>
                      <div className="label">或者尝试以下模版图片</div>
                    </div>
                  </Dragger>
                  <div
                    style={{
                      display: 'flex',
                      gap: 24,
                    }}
                  >
                    <img
                      style={{ width: 160, borderRadius: 4, cursor: 'pointer' }}
                      onClick={(e) => {
                        console.log(123123);
                        set_upload_img(
                          'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg',
                        );
                      }}
                      src={
                        'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg'
                      }
                    />
                    <img
                      style={{ width: 160, borderRadius: 4, cursor: 'pointer' }}
                      onClick={(e) => {
                        console.log(123123);
                        set_upload_img(
                          'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg',
                        );
                      }}
                      src={
                        'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg'
                      }
                    />
                    <img
                      style={{ width: 160, borderRadius: 4, cursor: 'pointer' }}
                      onClick={(e) => {
                        console.log(123123);
                        set_upload_img(
                          'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg',
                        );
                      }}
                      src={
                        'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg'
                      }
                    />
                  </div>
                </div>
              )}

              <div className="bottom-draw">
                <div className="left-wrapper">
                  <Tooltip title="和底图结构的相似程度，越高越相似。默认0.5">
                    <img src={'/imgs/wenhao.png'} className="icon" />
                  </Tooltip>
                  <div className="label">与底图的相似度：</div>
                  <div className="slide">
                    <Slider min={0} step={0.05} max={1} onChange={onChange} value={cnStrength} />
                  </div>
                  <Tooltip title="尽最大程度保持原图的材质、颜色进行渲染。默认不开启">
                    <img src={'/imgs/wenhao.png'} className="icon" style={{ marginLeft: 20 }} />
                  </Tooltip>
                  <div className="label">材质锁定：</div>
                  <div className="select">
                    <Select
                      defaultValue={1}
                      style={{
                        width: 120,
                      }}
                      value={lock}
                      onChange={(e) => set_lock(e)}
                      options={[
                        {
                          value: 1,
                          label: '不开启',
                        },
                        {
                          value: 0.7,
                          label: '低',
                        },
                        {
                          value: 0.5,
                          label: '中',
                        },
                        {
                          value: 0.3,
                          label: '高',
                        },
                      ]}
                    />
                  </div>
                </div>
                <div className="right-wrapper">
                  <ActionRightTickets_Small />
                  <Upload
                    name="image"
                    multiple={false}
                    maxCount={1}
                    disabled={has_start}
                    showUploadList={false}
                    beforeUpload={(file) => {
                      const img_size = file.size / 1024 / 1024;
                      const isImg = file.type.includes('image');
                      console.log('file', file);
                      if (!isImg) {
                        message.error(`请上传图片`);
                        return false;
                      }
                      if (img_size > 10) {
                        message.info('图片大小不能超过10M哦');
                        return false;
                      }
                      return true;
                    }}
                    customRequest={(option) => customRequest(option, 2)}
                  >
                    <div className="btn1">上传图片</div>
                  </Upload>
                  <div
                    className="btn2"
                    onMouseLeave={() => set_show_start_tab(false)}
                    onMouseEnter={() => {
                      set_show_start_tab(true);
                    }}
                    onClick={() => {
                      if (has_start) {
                        message.info('正在渲染中');
                        return;
                      }
                      if (upload_img) {
                        imgEditorRef.current?.prepare((mask, maskDataStr, baseImg) => {
                          maskRef.current = mask;
                          maskData.current = maskDataStr;
                          baseImgRef.current = baseImg;
                          start_task(1);
                        });
                      } else {
                        message.info('请上传图片');
                      }
                    }}
                  >
                    开始渲染 <DownOutlined className="btn2_icon" />
                    {show_start_tab ? (
                      <div className="continue_down">
                        <div
                          onClick={() =>
                            imgEditorRef.current?.prepare((mask, maskDataStr, baseImg) => {
                              maskRef.current = mask;
                              maskData.current = maskDataStr;
                              baseImgRef.current = baseImg;
                              start_task(1);
                            })
                          }
                        >
                          生成1张
                        </div>
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            if (userInfo?.type != 1 && userInfo?.type != 2) {
                              setShowRechargeModal(true);
                              return;
                            }
                            imgEditorRef.current?.prepare((mask, maskDataStr, baseImg) => {
                              maskRef.current = mask;
                              maskData.current = maskDataStr;
                              baseImgRef.current = baseImg;
                              start_task(2);
                            });
                          }}
                        >
                          生成2张
                          <img src="/imgs/iconvip.png" />
                        </div>
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            if (userInfo?.type != 1 && userInfo?.type != 2) {
                              setShowRechargeModal(true);
                              return;
                            }
                            imgEditorRef.current?.prepare((mask, maskDataStr, baseImg) => {
                              maskRef.current = mask;
                              maskData.current = maskDataStr;
                              baseImgRef.current = baseImg;
                              start_task(3);
                            });
                          }}
                        >
                          生成3张
                          <img src="/imgs/iconvip.png" />
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
            <div className="right">
              <ActionRightTickets />
              <div className="bottom">
                <div className="title">可渲染底图类型：</div>
                <div className="content">
                  <div className="pic-item">
                    <img
                      src={
                        'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/su%E6%88%AA%E5%9B%BE.jpeg'
                      }
                      className="picture"
                    />
                    <div className="name">SU截图</div>
                  </div>
                  <div className="pic-item">
                    <img
                      src={
                        'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/%E5%BB%BA%E7%AD%91%E5%AE%9E%E6%99%AF.jpeg'
                      }
                      className="picture"
                    />
                    <div className="name">实景图</div>
                  </div>
                  <div className="pic-item">
                    <img
                      src={
                        'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/%E5%BD%A9%E7%BB%98.jpeg'
                      }
                      className="picture"
                    />
                    <div className="name">彩绘</div>
                  </div>
                  <div className="pic-item">
                    <img
                      src={
                        'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/%E6%89%8B%E7%BB%98%E7%BA%BF%E7%A8%BF.jpeg'
                      }
                      className="picture"
                    />
                    <div className="name">手绘线稿</div>
                  </div>
                  <div className="pic-item">
                    <img
                      src={
                        'https://eva-1313581156.cos.ap-nanjing.myqcloud.com/Eva%E7%9B%B8%E5%85%B3/eva_imgs/web/ai%E8%AF%A6%E6%83%85%E9%A1%B5%E5%8F%B3%E4%BE%A7/%E5%BB%BA%E7%AD%91AI/%E5%BB%BA%E7%AD%91%E8%AF%A6%E6%83%85%E9%A1%B5/%E7%99%BD%E6%A8%A1.jpeg'
                      }
                      className="picture"
                    />
                    <div className="name">白膜</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Draw;
