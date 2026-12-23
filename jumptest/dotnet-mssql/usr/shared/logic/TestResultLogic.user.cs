
using System;


namespace jumptest
{
   
    public interface ITestResultUserLogic : ITestResultLogic
    {
        // User-defined methods
    }

    public class TestResultUserLogic : TestResultLogic, ITestResultUserLogic
    {
        public TestResultUserLogic()
        {
           
        }
        
    }
}

