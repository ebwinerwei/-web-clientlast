import COS from 'cos-js-sdk-v5';
const cos = new COS({
  Protocol: 'https:',
  SecretId: '',
  SecretKey: '',
});

export default cos;
