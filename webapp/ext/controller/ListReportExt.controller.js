sap.ui.define([
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
], function(MessageToast, MessageBox, Fragment, Filter,FilterOperator) {
    'use strict';

    var aItemsAsignacion = {};

    return {

        fnAsignarArea: async function(oEvent) {

            var that = this;
            await this.fnCantDoctos(); 
            
            let oModelCantidad = this.getView().getModel("modeloCantDoctos").getData();
            this.aItemsAsignacion = [];
            let aItemsTable = oEvent.getSource().getParent().getParent().getSelectedItems();

            // if(aItemsTable.length > 10){
            //    MessageBox.error("No es posible procesar mas de 10 registros masivamente");
            //    return;
            // }
            if(aItemsTable.length > oModelCantidad.results[0].CantidadDocumentos * 1){
                MessageBox.error("No es posible procesar más de " + oModelCantidad.results[0].CantidadDocumentos + " registros masivamente");
                return;
            }
            

            for(let i in aItemsTable){
                let oItem = aItemsTable[i].getBindingContext().getObject();
                this.aItemsAsignacion.push(oItem);
            }
  
            let oModel = this.getOwnerComponent().getModel("srvAreaDTE");
            let sEntity = "/AreaAsignacion";
       
            oModel.read(sEntity,{
                success: function(oReq, oRes){

                let oDatos = oRes.data;

                let oJsonModel = new sap.ui.model.json.JSONModel(oDatos);
                that.getView().setModel(oJsonModel, "modeloDataAsignacion");
                // Llamada de fragment para despliegue de POP UP
                that.fnDisplayPopUp();
                },                    
                error: function(oError){
                    console.log(oError);
                }
            });

        },

        fnDisplayPopUp: function(){

            let that = this;
            if (!that._pValueHelpDialog) {
                that._pValueHelpDialog = Fragment.load({
                    id: that.getView().getId(),
                    name: "cl.seidor.vitafoods.fe.zmonrecepfel.ext.fragment.extAsignarArea",
                    controller: that
                }).then(function (oDialog) {
                    that.getView().addDependent(oDialog);
                    return oDialog;
                });
            }

            this._pValueHelpDialog.then(function (oDialog) {

                let oModel = this.getView().getModel("modeloDataAsignacion").getData();

                var oJsonData = new sap.ui.model.json.JSONModel();
                var oDatos = [];
                oDatos.results = oModel.results;

                oJsonData.setData(oDatos);
                oDialog.setModel(oJsonData, "modeloPopUpAsignacion");

                sap.ui.core.BusyIndicator.hide();
                        
                oDialog.open();
            }.bind(this));
        },

        onSearch: function (oEvent) {
			var sValue = oEvent.getParameter("value");
			var oFilter = new Filter("CodigoArea", FilterOperator.Contains, sValue);
			var oBinding = oEvent.getParameter("itemsBinding");
			oBinding.filter([oFilter]);
		},

        onAsignarArea: function(oEvent){
            var aContexts = oEvent.getParameter("selectedContexts");
            if (aContexts && aContexts.length) {
                var sCodigoArea = oEvent.getParameter("selectedContexts").map(function (oContext) { return oContext.getObject().CodigoArea; }).join();
            }

            if(sCodigoArea == undefined){
                MessageBox.information("Debe seleccionar una area para continuar");
            }else{
                for(let ele in this.aItemsAsignacion)
                    {
                        let oItem = this.aItemsAsignacion[ele];
                        this.srvUpdateDteas(sCodigoArea, oItem.IdDTE);
                    }

                    setTimeout(() => {
                        MessageBox.information("Cambio de Área Realizado");                        
                    }, 1000);
            }

           
        },

        srvUpdateDteas: function(pArea, pIdDteSap){
            var oModel = this.getOwnerComponent().getModel("srvUpdateDTE");
            let oEntry = {};
            oEntry.Area = pArea;
            oEntry.IdDteSap = pIdDteSap;

            var that = this;
            sap.ui.core.BusyIndicator.show(0);
            
            oModel.create("/AsignacionSet", oEntry, {
                method: "POST",
                groupId :pIdDteSap,
                
                success:  function (oReq, oRes) {
                    sap.ui.core.BusyIndicator.hide();

                    let oHeaders = oRes.headers;

                    var mensaje = "Respuesta IDTESAP: "+pIdDteSap+ "\n";
                    var error = false;

                    if (oHeaders["sap-message"] != undefined) {
                        var sapMessage = JSON.parse(oHeaders["sap-message"]);
                        if (sapMessage.severity === "error") {
                            error = true;
                        }

                        var cant = sapMessage.details.length;

                        if (cant > 0) {

                            if (sapMessage.message != "") {
                                mensaje = mensaje + "* " + sapMessage.message + "\n";
                            }

                            for (var a in sapMessage.details) {

                                if (sapMessage.details[a].message !== "") {

                                    mensaje = mensaje + "* " + sapMessage.details[a].message + "\n";

                                    if (sapMessage.details[a].severity === "error") {
                                        error = true;
                                    }

                                }
                            }
                        } else {
                            mensaje =  mensaje + sapMessage.message;
                        }

                    }

                    if (error) {
                        MessageBox.error(mensaje);
                    } else{
                        // FSR: MessageBox.success(mensaje);                      
                    }
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                    MessageBox.error("Error srv DatosContabSet"+ oError);
                }
            });  
        },

        fnContabSinOC: function(oEvent){
            let that = this;
			this.oRejectDialog = null;
            let aItemsTable = oEvent.getSource().getParent().getParent().getSelectedItems();
            var sError = '';
            var sPath = '';
            let oModel = this.getView().getModel();
            oModel.refresh(true);

            if(sap.ui.getCore().byId("FecContab")){
                sap.ui.getCore().byId("FecContab").destroy();
            }

            let aItems = [];
   
            for(let p in aItemsTable){
                let oItem = aItemsTable[p].getBindingContext().getObject();
                sPath = aItemsTable[p].getBindingContextPath();
                oItem.Posicion = sPath;
                aItems.push(oItem);
                if(oItem.reglasOkStatus != 3){
                    sError = 'X';
                }
                if(oItem.StatusContab == 3){
                    sError = 'X';
                }
            }

            if(sError == 'X'){
                new sap.m.MessageBox.error("Documento ya contabilizado, no se puede volver a contabilizar.");
                return;
            }

            if (!this.oRejectDialog) {

                let dFecha = new Date();
                let sMes = parseInt(dFecha.getMonth())+1;
                let sFecha = dFecha.getDate()+"-"+ sMes +"-"+dFecha.getFullYear();

                this.oRejectDialog = new sap.m.Dialog({
                    title: "Completar información",
                    type: "Message",
                    content: [
                        new sap.m.Label({
                            text: "Fecha de Contabilizacion",
                            labelFor: "FecContab"
                        }),  
                                  
                        new sap.m.DatePicker("FecContab", {
                            width: "100%",
                            value : sFecha,
                            displayFormat : "dd-MM-yyyy"           
                            
                        })
                    ],


                    beginButton: new sap.m.Button({
                        type: "Emphasized",
                        text: "Confirmar",
                        press: function () {
							let sFechaContab = sap.ui.getCore().byId("FecContab").getDateValue();
                            
                            if(sFechaContab){
                                this.fnSrvContab(aItems, sFechaContab);    
                            }

                            //let oModel = that.getView().getModel();
                            // oModel.refresh(true);
                            this.oRejectDialog.close();
                            

                        }.bind(this)
                    }),
                    endButton: new sap.m.Button({
                        text: "Cancelar",
                        press: function () {
                            this.oRejectDialog.close();
                        }.bind(this)
                    })
                });
            }

            this.oRejectDialog.open();

        },

        fnSrvContab: async function(pItems, pFechaContab){
            for(let ele in pItems){
                let oItem = pItems[ele];
                var sRespuesta = await this.fnSrvContabSinOC(oItem.IdDTE, pFechaContab, oItem);
            }

            if(sRespuesta == 'X'){
                new sap.m.MessageBox.warning('Algunos documentos no se pudieron contabilizar, favor revise sección Log');
            }

            var oGoButton = sap.ui.getCore().byId("cl.seidor.vitafoods.fe.zmonrecepfel::sap.suite.ui.generic.template.ListReport.view.ListReport::Cabecera--listReportFilter-btnGo");
            if (oGoButton) {
                oGoButton.firePress(); 
            }


        },

        fnSrvContabSinOC: async function(pIdDTE, pFechaContab, oItem){
            const oPromise = await new Promise((resolve, reject) => {
                var that = this;
                var oModel = this.getOwnerComponent().getModel("sapServiceContabSinOC");
                let oEntry = {};
                var sWarning = '';
				var sPath = oItem.Posicion;
                oEntry.IdDTE = pIdDTE;
                oEntry.FechaContab = pFechaContab; 

                sap.ui.core.BusyIndicator.show(0);
                
                oModel.create("/DteSet", oEntry, {
                    method: "POST",
                    success:  function (oReq, oRes) {
                        sap.ui.core.BusyIndicator.hide();

                        let oModelAux = that.getView().getModel();
						sPath = sPath.replace('/', '');
						let oModifAux = oModelAux.oData[sPath];
						
                        oModifAux.reglasOkStatus = 1;
                        oModifAux.NroDocContable = '3aa32211'; //oRes.data.NroDocContable;
                        oModifAux.NroDocMaterial = '61aa1121'; // oRes.data.NroDocMaterial;
                        oModifAux.TipoDocCont    = 'RE';//oRes.data.TipoDocCont
                        oModifAux.AnioDocCont    = '2025'; //oRes.data.AnioDocCont
                        oModifAux.StatusContab   = '03';//oRes.data.StatusContab
						oModelAux.updateBindings(true);

/*
                        let oModelAux = that.getView().getModel();
                        let oModif = oModelAux.getProperty(sPath);
                        oModif.reglasOkStatus = 1;
                        oModif.NroDocContable = '2345678'; //oRes.data.NroDocContable;
                        oModif.NroDocMaterial = '987654321'; // oRes.data.NroDocMaterial;
                        oModif.TipoDocCont    = 'RE';//oRes.data.TipoDocCont
                        oModif.AnioDocCont    = '2025'; //oRes.data.AnioDocCont
                        oModif.StatusContab   = '03';//oRes.data.StatusContab
                        oModelAux.setProperty(sPath, oModif);
*/
                        // Validamos si NroDocContable viene con datos para enviar mensaje adv.
                        if(sWarning == ''){
                            if(oRes.data.NroDocContable){
                                sWarning = ''
                                resolve('');
                            }else{
                                sWarning = 'X'
                                resolve('X');
                            }
                        }else{
                            sWarning = 'X'
                            resolve('X');
                        }

                        
                        
                    },
                    error: function (oError) {
                        sap.ui.core.BusyIndicator.hide();
                        MessageBox.error("Error srv DatosContabSet"+ oError);
                    }
                });
            }); return oPromise;

        },

        fnCantDoctos: function() {
            var that = this;
        
            return new Promise(function(resolve, reject) {
                let oModel = that.getOwnerComponent().getModel("srvCantDoctos");
                let sPath = "/CantDoctos";
        
                oModel.read(sPath, {
                    success: function (oRet, oResponse) {
                        var datos = oResponse.data;
                        console.log("DOCUMENTOS A PROCESAR: ", datos);
        
                        var oJsonData = new sap.ui.model.json.JSONModel();
                        oJsonData.setData(datos);
                        that.getView().setModel(oJsonData, "modeloCantDoctos");
        
                        resolve(); // Promesa resuelta
                    },
                    error: function (oError) {
                        sap.ui.core.BusyIndicator.hide();
                        reject(oError); // Promesa rechazada
                    }
                });
            });
        },

        fnContabilizacionMasiva: async function(oEvent) {

            this.fnSrvIndImp();
            await this.fnCantDoctos(); 

            let oModelCantidad = this.getView().getModel("modeloCantDoctos").getData();
            console.log("DATOS OBTENIDOS: " + oModelCantidad);

            let aItemsTable = oEvent.getSource().getParent().getParent().getSelectedItems();
            let bContinuar = true;
            let aItems = [];

            if(aItemsTable.length > oModelCantidad.results[0].CantidadDocumentos * 1){
                MessageBox.error("No es posible procesar más de " + oModelCantidad.results[0].CantidadDocumentos + " registros masivamente");
                return;
            }
   
            for(let i in aItemsTable)
            {
                let oItemSet = {};
                let oItem = aItemsTable[i].getBindingContext().getObject();

                if(oItem.RefOC === ""){
                    MessageBox.error("Folio: " + oItem.Folio +" no tiene asociada una referencia 801");
                    return;
                }

                if(oItem.Evento === "R"){
                    MessageBox.error("Folio: " + oItem.Folio +"  esta Rechazado ante el SII");
                    return;
                }

                if(oItem.reglasOkStatus === 1){       
                    MessageBox.error("Folio: " + oItem.Folio +" no cumple con las reglas para contabilización");
                    return;
                }

                aItems.push(oItem);
            }




            if (!this.oRejectDialog) {

                let dFecha = new Date();
                let sMes = parseInt(dFecha.getMonth())+1;
                let sFecha = dFecha.getDate()+"-"+ sMes +"-"+dFecha.getFullYear();

                let oItem = new sap.ui.core.Item({text: "{modeloIndImpMas>IndicadoImpto} - {modeloIndImpMas>Descripcion}",  key:"{modeloIndImpMas>IndicadoImpto}"});

                this.oRejectDialog = new sap.m.Dialog({
                    title: "Completar información",
                    type: "Message",
                    content: [
                        new sap.m.Label({
                            text: "Fecha de Contabilizacion",
                            labelFor: "fechaContab"
                        }),  
                                  
                        new sap.m.DatePicker("fechaContab", {
                            width: "100%",
                            value : sFecha,
                            displayFormat : "dd-MM-yyyy"           
                            
                        })
                    ],


                    beginButton: new sap.m.Button({
                        type: "Emphasized",
                        text: "Confirmar",
                        press: function () {
                            var sIndImp = "0";
                            var dFechaContab = sap.ui.getCore().byId("fechaContab").getDateValue();
                            
                          
                            if(sap.ui.getCore().byId("fechaContab").getDateValue()===null){

                                let dFecha;
                                let sDia = sap.ui.getCore().byId("fechaContab").getValue().split("-")[0];
                                let sMes = sap.ui.getCore().byId("fechaContab").getValue().split("-")[1];
                                let sAnio = sap.ui.getCore().byId("fechaContab").getValue().split("-")[2];

                                dFecha = new Date(sAnio+"-"+sMes+"-"+sDia+" 00:00");

                                dFechaContab = dFecha;

                            }
                            //formato YYYY-MES-DD
                          //  let dFecha = new Date(sFechaContab);
                     

                            this.oRejectDialog.close();

                            this.fnProcesarContabMas(aItems, dFechaContab, sIndImp);

                        }.bind(this)
                    }),
                    endButton: new sap.m.Button({
                        text: "Cancelar",
                        press: function () {
                            this.oRejectDialog.close();
                        }.bind(this)
                    })
                });
            }

            this.oRejectDialog.open();

        },

        /*
        fnProcesarContabMas: function(pItems, pFechaContab, pIndImp)
        {
            for(let ele in pItems) {
                let oItem = pItems[ele];
                this.fnSrvContabMiro(oItem.TipoDte, oItem.IdDTE, pFechaContab,pIndImp, oItem.CodProveedor);
            }

            //EJECUTAR ALGO ACÁ
        }, */

        fnProcesarContabMas: async function(pItems, pFechaContab, pIndImp) {
            for (let oItem of pItems) {
                try {
                    await this.fnSrvContabMiro(oItem.TipoDte, oItem.IdDTE, pFechaContab, pIndImp, oItem.CodProveedor);
                } catch (err) {
                    console.error("Error procesando item:", err);
                }
            }
        
            // EJECUTAR ALGO ACÁ DESPUÉS DE QUE TODOS TERMINEN
            setTimeout(() => {
                var oGoButton = sap.ui.getCore().byId("cl.seidor.vitafoods.fe.zmonrecepfel::sap.suite.ui.generic.template.ListReport.view.ListReport::Cabecera--listReportFilter-btnGo");
                if (oGoButton) {
                    oGoButton.firePress(); 
                }
            }, 1000);
        },

        fnSrvIndImp: function()
        {

            sap.ui.core.BusyIndicator.show(0);
            var that = this;
            var oModel = this.getOwnerComponent().getModel("sapServiceIndImp");
            let sPath = "/IndImpto";

            
      
            oModel.read(sPath, {
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
                    var oJsonData = new sap.ui.model.json.JSONModel();
                    oJsonData.setData(datos);
                    oJsonData.setSizeLimit(10000);
                 
                    sap.ui.getCore().setModel(oJsonData, "modeloIndImpMas");

                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },

        /*
        fnSrvContabMiro:  function(pTipoDte, pIdDteSap, pFechaContab, pIndImpto, pProveedor)
        {

            var oModel = this.getOwnerComponent().getModel("sapServiceContab");
            let entry = {};
            entry.TipoDte = pTipoDte;
            entry.IdDteSap = pIdDteSap;
            entry.FechaContab = pFechaContab;
            entry.IndImpto = pIndImpto;
            entry.Proveedor = pProveedor;

            var that = this;
            sap.ui.core.BusyIndicator.show(0);
            
            oModel.create("/DatosContabSet", entry, {
                method: "POST",
                groupId :pIdDteSap,
                
                success:  function (oReq, oRes) {
                    sap.ui.core.BusyIndicator.hide();


                    let oHeaders = oRes.headers;

                  
                    var mensaje = "Respuesta IDTESAP: "+pIdDteSap+ "\n";
                    var error = false;

                    if (oHeaders["sap-message"] != undefined) {
                        var sapMessage = JSON.parse(oHeaders["sap-message"]);
                        if (sapMessage.severity === "error") {
                            error = true;
                        }

                        var cant = sapMessage.details.length;

                        if (cant > 0) {

                            if (sapMessage.message != "") {
                                mensaje = mensaje + "* " + sapMessage.message + "\n";
                            }

                            for (var a in sapMessage.details) {

                                if (sapMessage.details[a].message !== "") {

                                    mensaje = mensaje + "* " + sapMessage.details[a].message + "\n";

                                    if (sapMessage.details[a].severity === "error") {
                                        error = true;
                                    }

                                }
                            }
                        } else {

                            mensaje =  mensaje + sapMessage.message;
                        }
                    }

                    if (error) {
                        MessageBox.error(mensaje);
                    } else{

                        if(oRes.data.Factura !== "") {
                            MessageBox.success("Documento contabilizado: "+oRes.data.Factura);                      
                        }
                    }
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                    MessageBox.error("Error srv DatosContabSet"+ oError);
                }
            });
        }*/
        fnSrvContabMiro: function(pTipoDte, pIdDteSap, pFechaContab, pIndImpto, pProveedor) {
            var oModel = this.getOwnerComponent().getModel("sapServiceContab");
            let entry = {
                TipoDte: pTipoDte,
                IdDteSap: pIdDteSap,
                FechaContab: pFechaContab,
                IndImpto: pIndImpto,
                Proveedor: pProveedor
            };
        
            sap.ui.core.BusyIndicator.show(0);
        
            return new Promise((resolve, reject) => {
                oModel.create("/DatosContabSet", entry, {
                    method: "POST",
                    groupId: pIdDteSap,
        
                    success: function(oReq, oRes) {
                        sap.ui.core.BusyIndicator.hide();
                        let oHeaders = oRes.headers;
                        var mensaje = "Respuesta IDTESAP: " + pIdDteSap + "\n";
                        var error = false;
        
                        if (oHeaders["sap-message"] != undefined) {
                            var sapMessage = JSON.parse(oHeaders["sap-message"]);
                            if (sapMessage.severity === "error") {
                                error = true;
                            }
        
                            var cant = sapMessage.details.length;
                            if (cant > 0) {
                                if (sapMessage.message != "") {
                                    mensaje += "* " + sapMessage.message + "\n";
                                }
        
                                for (var a in sapMessage.details) {
                                    if (sapMessage.details[a].message !== "") {
                                        mensaje += "* " + sapMessage.details[a].message + "\n";
                                        if (sapMessage.details[a].severity === "error") {
                                            error = true;
                                        }
                                    }
                                }
                            } else {
                                mensaje += sapMessage.message;
                            }
                        }
        
                        if (error) {
                            MessageBox.error(mensaje);
                            reject(new Error(mensaje));
                        } else {
                            if (oRes.data.Factura !== "") {
                                MessageBox.success("Documento contabilizado: " + oRes.data.Factura);
                            }
                            resolve(oRes.data);
                        }
                    },
                    error: function(oError) {
                        sap.ui.core.BusyIndicator.hide();
                        MessageBox.error("Error srv DatosContabSet" + oError);
                        reject(oError);
                    }
                });
            });
        }

        
    };
});