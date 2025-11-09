# Eva Platform

This project is initialized with [Eva Platform](https://pro.ant.design). Follow is the quick guide for how to use.

## Environment Prepare

Install `node_modules`:

```bash
npm install
```

or

```bash
yarn
```

## Provided Scripts

Eva Platform provides some useful script to help you quick start and build with web project, code style check and test.

Scripts provided in `package.json`. It's safe to modify or add additional script:

### Start project

```bash
npm start
```

### Build project

```bash
npm run build
```

### Check code style

```bash
npm run lint
```

You can also use script to auto fix some lint error:

```bash
npm run lint:fix
```

### Test code

```bash
npm test
```

## More

You can view full document on our [official website](https://pro.ant.design). And welcome any feedback in our [github](https://github.com/ant-design/ant-design-pro).

打包需要修改：

config/config.ts 中 publicPath: './' 放开注释； src/config/global.tsx 中 dev_suffix 修改；**init**.py 中 Eva-Client/添加；'./client/index.html'放开注释
"# -web-clientnew1109" 
